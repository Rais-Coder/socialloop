import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import multer from "multer";
import { z } from "zod";
import { v2 as cloudinary } from "cloudinary";
import { User, Post } from "./models.js";

type Identity = { userId: string; username: string };
type AuthRequest = Request & { identity?: Identity };
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
const password = z
  .string()
  .min(8)
  .max(72)
  .refine((v) => Buffer.byteLength(v) <= 72);
const registration = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/),
  email,
  password,
});
const login = z.object({ email, password });
const id = (value: string | string[]) => {
  if (typeof value !== "string" || !/^[a-f0-9]{24}$/i.test(value))
    throw new HttpError(400, "Invalid post ID");
  return new mongoose.Types.ObjectId(value);
};
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 },
});
const signature = (b: Buffer) => {
  if (b.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return "jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return "png";
  if (
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  throw new HttpError(400, "Unsupported image format");
};
export function createApp(
  secret: string,
  origin: string,
  storage = {
    async save(buffer: Buffer) {
      const result = await new Promise<{
        secure_url: string;
        public_id: string;
      }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            { folder: "socialloop", resource_type: "image" },
            (error, data) =>
              error || !data
                ? reject(error ?? new Error("Upload failed"))
                : resolve(data),
          )
          .end(buffer);
      });
      return { imageUrl: result.secure_url, imagePublicId: result.public_id };
    },
    async remove(publicId: string) {
      await cloudinary.uploader.destroy(publicId);
    },
  },
) {
  if (secret.length < 32)
    throw new Error("JWT_SECRET must have at least 32 characters");
  const app = express();
  app.use(helmet(), cors({ origin }), express.json({ limit: "32kb" }));
  const authLimit = rateLimit({ windowMs: 900000, limit: 30 });
  const uploadLimit = rateLimit({ windowMs: 60000, limit: 10 });
  const authenticate = (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      req.identity = jwt.verify(
        req.headers.authorization?.replace(/^Bearer /, "") ?? "",
        secret,
        { algorithms: ["HS256"] },
      ) as Identity;
      next();
    } catch {
      res.status(401).json({ message: "Please sign in" });
    }
  };
  const session = (user: {
    _id: unknown;
    username: string;
    email: string;
  }) => ({
    user: { id: String(user._id), username: user.username, email: user.email },
    token: jwt.sign(
      { userId: String(user._id), username: user.username },
      secret,
      { algorithm: "HS256", expiresIn: "2h" },
    ),
  });
  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  const api = express.Router();
  app.use("/api/v1", api);
  api.post("/auth/register", authLimit, async (req, res) => {
    const input = registration.parse(req.body);
    const user = await User.create({
      username: input.username,
      normalizedUsername: input.username.toLowerCase(),
      email: input.email,
      passwordHash: await bcrypt.hash(input.password, 12),
    });
    res.status(201).json(session(user));
  });
  api.post("/auth/login", authLimit, async (req, res) => {
    const input = login.parse(req.body);
    const user = await User.findOne({ email: input.email }).select(
      "+passwordHash",
    );
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
      throw new HttpError(401, "Invalid email or password");
    res.json(session(user));
  });
  api.get("/auth/me", authenticate, async (req: AuthRequest, res) => {
    const user = await User.findById(req.identity!.userId);
    if (!user) throw new HttpError(401, "Account unavailable");
    res.json({
      id: String(user._id),
      username: user.username,
      email: user.email,
    });
  });
  api.post("/auth/logout", authenticate, (_req, res) => res.sendStatus(204));
  const projection = "-comments -imagePublicId";
  const feed = async (req: Request, res: Response, authorId?: string) => {
    const query = z
      .object({
        limit: z.coerce.number().int().min(1).max(30).default(10),
        sort: z.enum(["newest", "liked", "commented"]).default("newest"),
        q: z.string().max(100).optional(),
        cursor: z.string().max(500).optional(),
      })
      .parse(req.query);
    const filter: Record<string, unknown> = authorId ? { authorId } : {};
    if (query.q) {
      const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { text: { $regex: escaped, $options: "i" } },
        { username: { $regex: escaped, $options: "i" } },
      ];
    }
    const field =
      query.sort === "liked"
        ? "likesCount"
        : query.sort === "commented"
          ? "commentsCount"
          : null;
    if (query.cursor) {
      let cursor;
      try {
        cursor = z
          .object({
            date: z.string().datetime(),
            id: z.string().regex(/^[a-f0-9]{24}$/i),
            count: z.number().nonnegative(),
          })
          .parse(JSON.parse(Buffer.from(query.cursor, "base64url").toString()));
      } catch {
        throw new HttpError(400, "Invalid cursor");
      }
      const date = new Date(cursor.date);
      const conditions: Record<string, unknown>[] = [
        { createdAt: { $lt: date } },
        { createdAt: date, _id: { $lt: id(cursor.id) } },
      ];
      const boundary = field
        ? {
            $or: [
              { [field]: { $lt: cursor.count } },
              { [field]: cursor.count, $or: conditions },
            ],
          }
        : { $or: conditions };
      filter.$and = [boundary];
    }
    const sort: Record<string, 1 | -1> = field
      ? { [field]: -1, createdAt: -1, _id: -1 }
      : { createdAt: -1, _id: -1 };
    const rows = await Post.find(filter)
      .select(projection)
      .sort(sort)
      .limit(query.limit + 1)
      .lean();
    const more = rows.length > query.limit;
    const items = rows.slice(0, query.limit);
    const last = items.at(-1);
    res.json({
      items,
      nextCursor:
        more && last
          ? Buffer.from(
              JSON.stringify({
                date: last.createdAt,
                id: last._id,
                count: field ? last[field] : 0,
              }),
            ).toString("base64url")
          : null,
    });
  };
  api.get("/posts", (req, res) => feed(req, res));
  api.get("/users/me/posts", authenticate, (req: AuthRequest, res) =>
    feed(req, res, req.identity!.userId),
  );
  api.get("/users/me/stats", authenticate, async (req: AuthRequest, res) => {
    const [stats] = await Post.aggregate([
      {
        $match: { authorId: new mongoose.Types.ObjectId(req.identity!.userId) },
      },
      {
        $group: {
          _id: null,
          posts: { $sum: 1 },
          likes: { $sum: "$likesCount" },
          comments: { $sum: "$commentsCount" },
        },
      },
    ]);
    res.json(stats ?? { posts: 0, likes: 0, comments: 0 });
  });
  api.get("/posts/:postId", async (req, res) => {
    const post = await Post.findById(id(req.params.postId)).select(projection);
    if (!post) throw new HttpError(404, "Post not found");
    res.json(post);
  });
  api.get("/posts/:postId/comments", async (req, res) => {
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .default(1)
      .parse(req.query.page);
    const post = await Post.findById(id(req.params.postId)).select({
      comments: { $slice: [(page - 1) * 20, 20] },
      commentsCount: 1,
    });
    if (!post) throw new HttpError(404, "Post not found");
    res.json({ items: post.comments, total: post.commentsCount });
  });
  api.get("/posts/:postId/likes", async (req, res) => {
    const post = await Post.findById(id(req.params.postId)).select("likes");
    if (!post) throw new HttpError(404, "Post not found");
    res.json({ items: post.likes });
  });
  api.post(
    "/posts",
    authenticate,
    uploadLimit,
    upload.single("image"),
    async (req: AuthRequest, res) => {
      const text = z
        .string()
        .trim()
        .max(2000)
        .default("")
        .parse(req.body?.text);
      if (!text && !req.file) throw new HttpError(400, "Add text or an image");
      let image: { imageUrl: string; imagePublicId: string } | undefined;
      if (req.file) {
        signature(req.file.buffer);
        image = await storage.save(req.file.buffer);
      }
      try {
        const post = await Post.create({
          authorId: req.identity!.userId,
          username: req.identity!.username,
          text,
          ...image,
        });
        res.status(201).json(post);
      } catch (error) {
        if (image) await storage.remove(image.imagePublicId);
        throw error;
      }
    },
  );
  for (const method of ["put", "delete"] as const) {
    api[method](
      "/posts/:postId/like",
      authenticate,
      async (req: AuthRequest, res) => {
        const postId = id(req.params.postId);
        const userId = new mongoose.Types.ObjectId(req.identity!.userId);
        const filter =
          method === "put"
            ? {
                _id: postId,
                "likes.userId": { $ne: userId },
                likesCount: { $lt: 5000 },
              }
            : { _id: postId, "likes.userId": userId };
        const update =
          method === "put"
            ? {
                $push: {
                  likes: {
                    userId,
                    username: req.identity!.username,
                    createdAt: new Date(),
                  },
                },
                $inc: { likesCount: 1 },
              }
            : { $pull: { likes: { userId } }, $inc: { likesCount: -1 } };
        const post =
          (await Post.findOneAndUpdate(filter, update, {
            returnDocument: "after",
          }).select(projection)) ??
          (await Post.findById(postId).select(projection));
        if (!post) throw new HttpError(404, "Post not found");
        if (
          method === "put" &&
          !post.likes.some((l) => String(l.userId) === String(userId))
        )
          throw new HttpError(409, "Like limit reached");
        res.json(post);
      },
    );
  }
  api.post(
    "/posts/:postId/comments",
    authenticate,
    async (req: AuthRequest, res) => {
      const text = z.string().trim().min(1).max(500).parse(req.body.text);
      const postId = id(req.params.postId);
      const comment = {
        _id: new mongoose.Types.ObjectId(),
        ...req.identity!,
        text,
        createdAt: new Date(),
      };
      const post = await Post.findOneAndUpdate(
        { _id: postId, commentsCount: { $lt: 5000 } },
        { $push: { comments: comment }, $inc: { commentsCount: 1 } },
        { returnDocument: "after" },
      ).select(projection);
      if (!post)
        throw new HttpError(
          (await Post.exists({ _id: postId })) ? 409 : 404,
          "Post unavailable or comment limit reached",
        );
      res.status(201).json({ comment, post });
    },
  );
  app.use((_req, res) => res.status(404).json({ message: "Not found" }));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError)
      return res.status(err.status).json({ message: err.message });
    if (err instanceof z.ZodError)
      return res
        .status(400)
        .json({ message: err.issues[0]?.message ?? "Invalid input" });
    if (err instanceof multer.MulterError)
      return res.status(400).json({ message: "Invalid or oversized upload" });
    if ((err as { code?: number })?.code === 11000)
      return res
        .status(409)
        .json({ message: "Email or username already registered" });
    const status = (err as { status?: number })?.status;
    if (status === 400 || status === 413)
      return res
        .status(status)
        .json({
          message: status === 413 ? "Request too large" : "Malformed request",
        });
    res.status(500).json({ message: "Something went wrong" });
  });
  return app;
}

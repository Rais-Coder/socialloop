import "dotenv/config";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import express from "express";
import { createApp } from "./app.js";
import { User, Post } from "./models.js";
const { MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN, PORT = "4000" } = process.env;
if (!MONGODB_URI || !JWT_SECRET || !CLIENT_ORIGIN)
  throw new Error("Required environment configuration missing");
await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
await Promise.all([User.init(), Post.init()]);
const localStorage = process.env.LOCAL_IMAGE_STORAGE === "true";
if (localStorage && process.env.NODE_ENV === "production")
  throw new Error("Local storage is development only");
if (!localStorage && !process.env.CLOUDINARY_URL)
  throw new Error("CLOUDINARY_URL must be configured");
const directory = path.resolve(".uploads");
const app = localStorage
  ? createApp(JWT_SECRET, CLIENT_ORIGIN, {
      async save(buffer) {
        await mkdir(directory, { recursive: true });
        const extension =
          buffer[0] === 255 ? "jpg" : buffer[0] === 137 ? "png" : "webp";
        const imagePublicId = randomUUID() + "." + extension;
        await writeFile(path.join(directory, imagePublicId), buffer);
        return {
          imagePublicId,
          imageUrl: "http://localhost:" + PORT + "/uploads/" + imagePublicId,
        };
      },
      async remove(publicId) {
        await unlink(path.join(directory, path.basename(publicId)));
      },
    })
  : createApp(JWT_SECRET, CLIENT_ORIGIN);
const serverApp = express();
if (process.env.NODE_ENV === "production") {
  serverApp.set("trust proxy", 1);
  app.set("trust proxy", 1);
}
if (localStorage)
  serverApp.use(
    "/uploads",
    express.static(directory, {
      setHeaders: (res) =>
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin"),
    }),
  );
serverApp.use(app);
export const server = serverApp.listen(Number(PORT), () =>
  console.log("SocialLoop API ready"),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(() => void mongoose.disconnect().then(() => process.exit(0))),
  );

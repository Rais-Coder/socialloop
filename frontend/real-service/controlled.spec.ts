import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { config } from "../../backend/node_modules/dotenv/lib/main.js";
import mongoose from "../../backend/node_modules/mongoose/index.js";

const isolatedDatabase = process.env.SOCIALLOOP_SMOKE_DB === "isolated";
test(
  isolatedDatabase
    ? "controlled isolated MongoDB and real Cloudinary browser acceptance"
    : "controlled Atlas and Cloudinary two-user browser acceptance",
  async ({ browser }) => {
    config({ path: path.resolve("../backend/.env"), override: true });
    const uri = process.env.MONGODB_URI;
    const secret = process.env.JWT_SECRET;
    if (
      (!isolatedDatabase && !uri?.startsWith("mongodb+srv://")) ||
      !secret ||
      !process.env.CLOUDINARY_URL ||
      process.env.LOCAL_IMAGE_STORAGE !== "false"
    ) {
      throw new Error("Real-service environment is not configured");
    }
    const { createApp } = await import("../../backend/src/app.js");
    const { User, Post } = await import("../../backend/src/models.js");
    const { removeAndVerifyCloudImage } =
      await import("../../backend/tests/cloud-cleanup.js");
    const { v2: cloudinary } =
      await import("../../backend/node_modules/cloudinary/cloudinary.js");
    const suffix = randomBytes(8).toString("hex");
    const names = ["smoke_a_" + suffix, "smoke_b_" + suffix];
    const emails = names.map((name) => name + "@example.test");
    const password = randomBytes(24).toString("hex");
    const caption = "Controlled smoke " + suffix;
    const commentText = "Smoke comment " + suffix;
    const base = "http://127.0.0.1:4002/api/v1";
    const a = await browser.newContext();
    const b = await browser.newContext();
    const pageA = await a.newPage();
    const pageB = await b.newPage();
    let server: ReturnType<ReturnType<typeof createApp>["listen"]> | undefined;
    let databaseVerified = false;
    let mongo: { stop(): Promise<unknown> } | undefined;
    const expectedDatabase = isolatedDatabase
      ? "socialloop_cloudinary_smoke"
      : "socialloop";
    try {
      // Do not expose errors containing a connection URI or account name.
      try {
        let connectionUri = uri;
        if (isolatedDatabase) {
          const { MongoMemoryServer } =
            await import("../../backend/node_modules/mongodb-memory-server/index.js");
          const { mongoBinary } =
            await import("../../backend/tests/mongo-binary.js");
          const instance = await MongoMemoryServer.create({
            binary: mongoBinary,
          });
          mongo = instance;
          connectionUri = instance.getUri(expectedDatabase);
        }
        await mongoose.connect(connectionUri!, {
          serverSelectionTimeoutMS: 15000,
        });
      } catch {
        throw new Error(
          isolatedDatabase
            ? "Isolated MongoDB connection failed during controlled smoke"
            : "Atlas connection failed during controlled smoke",
        );
      }
      if (mongoose.connection.db?.databaseName !== expectedDatabase)
        throw new Error("Unexpected database");
      databaseVerified = true;
      await Promise.all([User.init(), Post.init()]);
      server = createApp(secret, "http://127.0.0.1:5175").listen(
        4002,
        "127.0.0.1",
      );
      await new Promise<void>((resolve, reject) => {
        server!.once("listening", resolve);
        server!.once("error", reject);
      });
      async function registerAndLogin(page: typeof pageA, index: number) {
        await page.goto("/signup");
        await page.getByLabel("Username").fill(names[index]);
        await page.getByLabel("Email").fill(emails[index]);
        await page.getByLabel(/^Password/).fill(password);
        await page.getByLabel("Confirm password").fill(password);
        await page.getByRole("button", { name: "Sign up" }).click();
        await expect(
          page.getByRole("heading", { name: "Social feed" }),
        ).toBeVisible();
        await page.goto("/profile");
        await page.getByRole("button", { name: "Logout" }).click();
        await page.goto("/login");
        await page.getByLabel("Email").fill(emails[index]);
        await page.getByLabel(/^Password/).fill(password);
        await page.getByRole("button", { name: "Sign in" }).click();
        await expect(
          page.getByRole("heading", { name: "Social feed" }),
        ).toBeVisible();
      }
      await registerAndLogin(pageA, 0);
      await pageA.getByRole("button", { name: "Post", exact: true }).click();
      await expect(pageA.getByText("Add text or an image")).toBeVisible();
      await pageA.getByPlaceholder("What's on your mind?").fill(caption);
      await pageA.getByRole("button", { name: "Post", exact: true }).click();
      await expect(pageA.getByText(caption, { exact: true })).toBeVisible();
      for (const text of ["", caption + " combined"]) {
        await pageA
          .locator("input[type=file]")
          .setInputFiles("e2e/fixtures/weekend-sketch.png");
        if (text)
          await pageA.getByPlaceholder("What's on your mind?").fill(text);
        await pageA.getByRole("button", { name: "Post", exact: true }).click();
        await expect(pageA.getByAltText("Selected image")).toHaveCount(0, {
          timeout: 30000,
        });
      }
      const userA = await User.findOne({
        username: names[0],
        email: emails[0],
      });
      expect(userA).toBeTruthy();
      const posts = await Post.find({ authorId: userA!._id }).lean();
      expect(posts).toHaveLength(3);
      const images = posts.filter((post) => post.imagePublicId);
      expect(images).toHaveLength(2);
      for (const post of images) {
        expect(post.imageUrl?.startsWith("https://")).toBeTruthy();
        const response = await fetch(post.imageUrl!, {
          signal: AbortSignal.timeout(20000),
        });
        expect(response.ok).toBeTruthy();
        expect(
          response.headers.get("content-type")?.startsWith("image/"),
        ).toBeTruthy();
        await response.arrayBuffer();
        const resource = await cloudinary.api.resource(post.imagePublicId!);
        expect(resource.public_id === post.imagePublicId).toBeTruthy();
      }
      await registerAndLogin(pageB, 1);
      const post = pageB
        .locator("article")
        .filter({ has: pageB.getByText(caption, { exact: true }) });
      await expect(post).toBeVisible();
      const likeResponse = pageB.waitForResponse(
        (response) =>
          response.url().endsWith("/like") &&
          response.request().method() === "PUT",
      );
      await post.getByLabel("Like post").click();
      await expect(post.getByText("1 Like", { exact: true })).toBeVisible();
      expect((await likeResponse).ok()).toBeTruthy();
      await post.getByRole("link", { name: "0 Comments" }).click();
      await pageB.getByLabel("Write a comment").fill(commentText);
      const commentResponse = pageB.waitForResponse(
        (response) =>
          response.url().endsWith("/comments") &&
          response.request().method() === "POST",
      );
      await pageB.getByLabel("Send comment").click();
      await expect(pageB.getByText(commentText, { exact: true })).toBeVisible();
      expect((await commentResponse).ok()).toBeTruthy();
      await pageB.reload();
      await expect(pageB.getByText(commentText, { exact: true })).toBeVisible();
      await expect(pageB.getByText("Liked by " + names[1])).toBeVisible();
      const stored = await Post.findOne({
        authorId: userA!._id,
        text: caption,
      }).lean();
      expect(stored?.likesCount).toBe(1);
      expect(stored?.commentsCount).toBe(1);
      expect(stored?.likes[0]?.username).toBe(names[1]);
      expect(stored?.comments[0]?.username).toBe(names[1]);
      const token = await pageB.evaluate(() =>
        sessionStorage.getItem("socialloop.token"),
      );
      expect(
        (
          await pageB.request.delete(base + "/posts/" + stored!._id, {
            headers: { Authorization: "Bearer " + token },
          })
        ).status(),
      ).toBe(404);
      expect(
        (
          await pageB.request.put(base + "/posts/" + stored!._id + "/like")
        ).status(),
      ).toBe(401);
      for (const width of [390, 768, 1024, 1440]) {
        await pageB.setViewportSize({ width, height: 900 });
        await pageB.goto("/");
        await expect(pageB.getByText(caption, { exact: true })).toBeVisible();
        expect(
          await pageB.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBeTruthy();
      }
      const guest = await browser.newPage();
      try {
        await guest.goto("/");
        await expect(guest.getByText(caption, { exact: true })).toBeVisible();
      } finally {
        await guest.close();
      }
      console.log(
        "Real Cloudinary with " +
          (isolatedDatabase ? "isolated MongoDB" : "Atlas") +
          ": browser signup/login, three post types, delivery, engagement persistence, guest and authorization checks, four viewport widths PASS",
      );
    } finally {
      await a.close();
      await b.close();
      // Exact generated identities are the only records eligible for cleanup.
      if (databaseVerified) {
        try {
          const users = await User.find({
            $or: names.map((username, index) => ({
              username,
              email: emails[index],
            })),
          }).select("_id");
          const ids = users.map((user) => user._id);
          const posts = await Post.find({ authorId: { $in: ids } }).select(
            "_id imagePublicId",
          );
          for (const post of posts) {
            if (!post.imagePublicId) continue;
            await removeAndVerifyCloudImage(post.imagePublicId);
          }
          await Post.deleteMany({
            _id: { $in: posts.map((post) => post._id) },
            authorId: { $in: ids },
          });
          await User.deleteMany({
            _id: { $in: ids },
            $or: names.map((username, index) => ({
              username,
              email: emails[index],
            })),
          });
          expect(await Post.countDocuments({ authorId: { $in: ids } })).toBe(0);
          expect(await User.countDocuments({ _id: { $in: ids } })).toBe(0);
          console.log(
            "Controlled smoke cleanup: exact generated accounts, posts and Cloudinary images removed",
          );
        } finally {
          if (server)
            await new Promise<void>((resolve) =>
              server!.close(() => resolve()),
            );
          await mongoose.disconnect();
          await mongo?.stop();
        }
      } else {
        await mongoose.disconnect();
        await mongo?.stop();
      }
    }
  },
);

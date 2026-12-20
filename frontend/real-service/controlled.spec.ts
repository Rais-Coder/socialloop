import { test, expect, type Page, type Route } from "@playwright/test";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { config } from "../../backend/node_modules/dotenv/lib/main.js";
import mongoose from "../../backend/node_modules/mongoose/index.js";

// Hold a real mutation before it reaches the server, then assert the optimistic UI
// and the pre-mutation database state. Always release the request on failure.
async function verifyOptimisticMutation(
  page: Page,
  url: string,
  method: "PUT" | "POST",
  action: () => Promise<void>,
  verifyPending: () => Promise<void>,
) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const handler = async (route: Route) => {
    if (route.request().method() === method) await gate;
    await route.continue();
  };
  await page.route(url, handler);
  const response = page.waitForResponse(
    (result) => result.url() === url && result.request().method() === method,
  );
  let completed: Awaited<typeof response> | undefined;
  try {
    await action();
    await verifyPending();
  } finally {
    release();
    completed = await response.catch(() => undefined);
    await page.unroute(url, handler);
  }
  expect(completed?.ok()).toBeTruthy();
}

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
    console.log("Controlled smoke run suffix: " + suffix);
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
      const db = mongoose.connection.db!;
      const collectionNames = async () =>
        (await db.listCollections().toArray())
          .map((collection) => collection.name)
          .sort();
      expect(await collectionNames()).toEqual(["posts", "users"]);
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
      async function publish(text: string, withImage: boolean) {
        await pageA.getByPlaceholder("What's on your mind?").fill(text);
        if (withImage) {
          await pageA
            .locator("input[type=file]")
            .setInputFiles("e2e/fixtures/weekend-sketch.png");
          await expect(pageA.getByAltText("Selected image")).toBeVisible();
        }
        const response = pageA.waitForResponse(
          (result) =>
            result.url() === base + "/posts" &&
            result.request().method() === "POST",
        );
        await pageA.getByRole("button", { name: "Post", exact: true }).click();
        expect((await response).status()).toBe(201);
        await expect(pageA.getByAltText("Selected image")).toHaveCount(0, {
          timeout: 30000,
        });
        await expect(
          pageA.getByPlaceholder("What's on your mind?"),
        ).toHaveValue("");
      }
      await publish(caption, false);
      await expect(pageA.getByText(caption, { exact: true })).toBeVisible();
      await publish("", true);
      await publish(caption + " combined", true);
      const userA = await User.findOne({
        username: names[0],
        email: emails[0],
      });
      expect(userA).toBeTruthy();
      const posts = await Post.find({ authorId: userA!._id }).lean();
      expect(posts.length).toBe(3);
      const textOnly = posts.find((post) => post.text === caption);
      expect(Boolean(textOnly && !textOnly.imagePublicId)).toBe(true);
      expect(posts.some((post) => !post.text && !!post.imagePublicId)).toBe(
        true,
      );
      expect(
        posts.some(
          (post) => post.text === caption + " combined" && !!post.imagePublicId,
        ),
      ).toBe(true);
      const images = posts.filter((post) => post.imagePublicId);
      expect(images.length).toBe(2);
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
      const postId = String(textOnly!._id);
      const token = await pageB.evaluate(() =>
        sessionStorage.getItem("socialloop.token"),
      );
      expect(Boolean(token)).toBeTruthy();
      const headers = { Authorization: "Bearer " + token };
      await verifyOptimisticMutation(
        pageB,
        base + "/posts/" + postId + "/like",
        "PUT",
        () => post.getByLabel("Like post").click(),
        async () => {
          await expect(post.getByText("1 Like", { exact: true })).toBeVisible();
          expect((await Post.findById(postId).lean())?.likesCount).toBe(0);
        },
      );
      const duplicateResults = await Promise.all(
        Array.from({ length: 5 }, () =>
          pageB.request.put(base + "/posts/" + postId + "/like", { headers }),
        ),
      );
      expect(duplicateResults.every((result) => result.ok())).toBe(true);
      const afterDuplicates = await Post.findById(postId).lean();
      expect(afterDuplicates?.likesCount).toBe(1);
      expect(afterDuplicates?.likes).toHaveLength(1);
      await post.getByLabel("Unlike post").click();
      await expect(post.getByText("0 Likes", { exact: true })).toBeVisible();
      await expect
        .poll(async () => (await Post.findById(postId).lean())?.likesCount)
        .toBe(0);
      await post.getByLabel("Like post").click();
      await expect
        .poll(async () => (await Post.findById(postId).lean())?.likesCount)
        .toBe(1);

      await post.getByRole("link", { name: "0 Comments" }).click();
      await expect(pageB.getByText("Be the first to comment.")).toBeVisible();
      await pageB.getByLabel("Write a comment").fill(commentText);
      await verifyOptimisticMutation(
        pageB,
        base + "/posts/" + postId + "/comments",
        "POST",
        () => pageB.getByLabel("Send comment").click(),
        async () => {
          await expect(
            pageB.getByText(commentText, { exact: true }),
          ).toBeVisible();
          await expect(pageB.getByText("Sending...")).toBeVisible();
          expect((await Post.findById(postId).lean())?.commentsCount).toBe(0);
        },
      );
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
      // Scope search and pagination to the randomly generated author. No
      // unrelated record is read into test assertions or changed.
      const seen = new Set<string>();
      let cursor: string | undefined;
      for (let page = 0; page < 3; page++) {
        const response = await pageB.request.get(base + "/posts", {
          params: { q: names[0], limit: 1, ...(cursor ? { cursor } : {}) },
        });
        expect(response.ok()).toBeTruthy();
        const data = (await response.json()) as {
          items: { _id: string; username: string }[];
          nextCursor: string | null;
        };
        expect(data.items).toHaveLength(1);
        expect(data.items[0].username === names[0]).toBe(true);
        expect(seen.has(data.items[0]._id)).toBe(false);
        seen.add(data.items[0]._id);
        if (page < 2) expect(Boolean(data.nextCursor)).toBe(true);
        else expect(data.nextCursor).toBeNull();
        cursor = data.nextCursor ?? undefined;
      }
      expect([...seen].sort()).toEqual(
        posts.map((post) => String(post._id)).sort(),
      );
      await pageB.goto("/");
      const searchResponse = pageB.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          url.pathname.endsWith("/posts") &&
          url.searchParams.get("q") === names[0]
        );
      });
      await pageB.getByPlaceholder("Search posts or usernames").fill(names[0]);
      expect((await searchResponse).ok()).toBeTruthy();
      await expect(pageB.locator("article")).toHaveCount(3);
      await expect(pageB.getByText(caption, { exact: true })).toBeVisible();
      expect(await collectionNames()).toEqual(["posts", "users"]);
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
          ": browser signup/login, three post types, delivery, optimistic updates before server writes, concurrent duplicate likes, unlike, persistence, search, cursor pagination, exact collections, guest and authorization checks, four viewport widths PASS",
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
          expect(
            (await mongoose.connection.db!.listCollections().toArray())
              .map((collection) => collection.name)
              .sort(),
          ).toEqual(["posts", "users"]);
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

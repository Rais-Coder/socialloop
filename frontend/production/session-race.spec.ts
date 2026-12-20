import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { config } from "../../backend/node_modules/dotenv/lib/main.js";
import mongoose from "../../backend/node_modules/mongoose/index.js";

const api = "https://socialloop-api.onrender.com/api/v1";
const frontend = "https://socialloop-demo.vercel.app";

test("deployed session restoration protects authenticated interactions", async ({
  browser,
}) => {
  config({ path: path.resolve("../backend/.env"), override: true });
  const uri = process.env.MONGODB_URI;
  if (!uri?.startsWith("mongodb+srv://"))
    throw new Error("Cleanup connection required");
  const { User, Post } = await import("../../backend/src/models.js");
  const suffix = randomBytes(8).toString("hex");
  const username = "smoke_a_" + suffix;
  const email = username + "@example.test";
  console.log("Session-restoration smoke suffix: " + suffix);
  const page = await browser.newPage();
  let connected = false;
  let release = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    } catch {
      throw new Error("Cleanup database unavailable");
    }
    if (mongoose.connection.db?.databaseName !== "socialloop")
      throw new Error("Unexpected database");
    connected = true;
    const registered = await page.request.post(api + "/auth/register", {
      data: { username, email, password: randomBytes(24).toString("hex") },
    });
    expect(registered.status()).toBe(201);
    const session = (await registered.json()) as { token: string };
    const user = await User.findOne({ username, email }).select("_id");
    expect(Boolean(user)).toBe(true);
    await page.addInitScript(
      (token) => sessionStorage.setItem("socialloop.token", token),
      session.token,
    );
    await page.route(api + "/auth/me", async (route) => {
      if (route.request().method() === "GET") await hold;
      await route.continue();
    });
    const pending = page
      .waitForResponse(
        (response) =>
          response.url() === api + "/auth/me" &&
          response.request().method() === "GET",
        {
          timeout: 15000,
        },
      )
      .catch(() => undefined);
    try {
      await page.goto(frontend + "/");
      await expect(page.getByRole("status")).toContainText("Restoring session");
      await expect(
        page.getByRole("button", { name: "Post", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("link", { name: "Sign in", exact: true }),
      ).toHaveCount(0);
      expect(await Post.countDocuments({ authorId: user!._id })).toBe(0);
    } finally {
      release();
    }
    expect((await pending)?.status()).toBe(200);
    await expect(page.locator('header a[href="/profile"]')).toBeVisible();
    await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Post", exact: true }),
    ).toBeEnabled();
    expect(new URL(page.url()).pathname).toBe("/");
    expect(await Post.countDocuments({ authorId: user!._id })).toBe(0);
    console.log(
      "Deployed restoration PASS: pending identity hides guest controls; restored session enables composer without redirect.",
    );
  } finally {
    release();
    await page.close();
    if (connected) {
      try {
        const user = await User.findOne({ username, email }).select("_id");
        // The test holds identity and never intends to create a post.
        if (user) {
          expect(await Post.countDocuments({ authorId: user._id })).toBe(0);
          await User.deleteOne({ _id: user._id, username, email });
        }
        expect(await User.countDocuments({ username, email })).toBe(0);
        console.log(
          "Session-restoration cleanup: exact generated user removed, no posts created.",
        );
      } finally {
        await mongoose.disconnect();
      }
    } else await mongoose.disconnect();
  }
});

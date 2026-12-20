import { test, expect, type Page, type Route } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { performance } from "node:perf_hooks";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { config } from "../../backend/node_modules/dotenv/lib/main.js";
import mongoose from "../../backend/node_modules/mongoose/index.js";

const FRONTEND = "https://socialloop-demo.vercel.app";
const API = "https://socialloop-api.onrender.com/api/v1";
const requirements = [
  "Anonymous public feed",
  "Two synthetic registrations",
  "Login and logout",
  "Duplicate registration",
  "Invalid credentials",
  "Authentication refresh persistence",
  "Text-only post",
  "Image-only post",
  "Combined post",
  "Empty post rejection",
  "Real Cloudinary HTTPS delivery",
  "Cross-user feed",
  "Author username",
  "Like and unlike",
  "Duplicate like prevention",
  "Optimistic like before write",
  "Comment creation",
  "Comment username",
  "Optimistic comment before write",
  "Engagement refresh persistence",
  "Username and content search",
  "Cursor pagination and Load More",
  "Popularity sorting",
  "Post detail navigation",
  "Profile",
  "Dark/light theme",
  "Direct route refresh",
  "Unauthorized mutations",
  "Invalid input and file validation",
  "Four responsive viewports",
  "Mobile navigation",
  "Browser console/network health",
  "Loading, empty, error states",
  "Exactly two collections",
  "Stored engagement and usernames",
  "Persistent images after refresh",
];
type Status = "PASS" | "FAIL" | "SKIP" | "BLOCKED";
type Result = {
  id: number;
  requirement: string;
  status: Status;
  ms?: number;
  note?: string;
};
const statusReport: Result[] = requirements.map((requirement, index) => ({
  id: index + 1,
  requirement,
  status: "BLOCKED",
}));
const metrics: Record<string, number> = {};
const unexpected = {
  pageErrors: 0,
  consoleErrors: 0,
  httpFailures: 0,
  requestFailures: 0,
};
const safeMessage = (error: unknown) =>
  error instanceof Error ? error.name : "ServiceError";
function gate() {
  let release = () => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}
async function optimistic(
  page: Page,
  url: string,
  method: "PUT" | "POST",
  action: () => Promise<void>,
  pending: () => Promise<void>,
  metric: string,
) {
  const hold = gate();
  const handler = async (route: Route) => {
    if (route.request().method() === method) await hold.promise;
    await route.continue();
  };
  await page.route(url, handler);
  const response = page.waitForResponse(
    (result) => result.url() === url && result.request().method() === method,
  );
  let completed: Awaited<typeof response> | undefined;
  try {
    const start = performance.now();
    await action();
    await pending();
    metrics[metric + "PendingUI_ms"] = Math.round(performance.now() - start);
  } finally {
    const start = performance.now();
    hold.release();
    completed = await response.catch(() => undefined);
    metrics[metric + "ReleaseToResponse_ms"] = Math.round(
      performance.now() - start,
    );
    await page.unroute(url, handler);
  }
  expect(completed?.ok()).toBeTruthy();
}

test("production acceptance against deployed Vercel and Render", async ({
  browser,
}) => {
  config({ path: path.resolve("../backend/.env"), override: true });
  const uri = process.env.MONGODB_URI;
  const cloudUrl = process.env.CLOUDINARY_URL;
  if (
    !uri?.startsWith("mongodb+srv://") ||
    !cloudUrl ||
    process.env.LOCAL_IMAGE_STORAGE !== "false"
  )
    throw new Error(
      "Cleanup credentials must be configured locally before hosted testing",
    );
  const { User, Post } = await import("../../backend/src/models.js");
  const { removeAndVerifyCloudImage } =
    await import("../../backend/tests/cloud-cleanup.js");
  const { v2: cloudinary } =
    await import("../../backend/node_modules/cloudinary/cloudinary.js");
  const suffix = randomBytes(8).toString("hex");
  const names = ["smoke_a_" + suffix, "smoke_b_" + suffix];
  const emails = names.map((name) => name + "@example.test");
  const password = randomBytes(24).toString("hex");
  const caption = "Hosted acceptance " + suffix;
  const commentText = "Hosted comment " + suffix;
  console.log("Hosted smoke suffix: " + suffix);
  const contexts = await Promise.all([
    browser.newContext(),
    browser.newContext(),
    browser.newContext(),
  ]);
  const [a, b, guest] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  const pages = [a, b, guest];
  let controlledError = false;
  let expectAuthFailure = false;
  let actualApiRequests = 0;
  let unexpectedApiOrigins = 0;
  const assets = new Set<string>();
  const responseScans: Promise<void>[] = [];
  let apiResponsesScanned = 0;
  const networkSecretMatches = new Set<string>();
  const sensitive = [
    uri,
    cloudUrl,
    process.env.JWT_SECRET,
    new URL(uri).password,
    new URL(cloudUrl).password,
    new URL(cloudUrl).username,
  ].filter((value): value is string => Boolean(value) && value!.length >= 8);
  // Never write response bodies, credential values or real user records to logs.
  const hasCredentials = (body: string) =>
    sensitive.some((value) => body.includes(value)) ||
    /mongodb\+srv:\/\/|cloudinary:\/\/|"passwordHash"\s*:/.test(body);
  for (const page of pages) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(60000);
    page.on("pageerror", () => unexpected.pageErrors++);
    page.on("console", (message) => {
      if (message.type() === "error" && !controlledError && !expectAuthFailure)
        unexpected.consoleErrors++;
    });
    page.on("requestfailed", (request) => {
      if (
        !controlledError &&
        !expectAuthFailure &&
        !request.failure()?.errorText.includes("ERR_ABORTED")
      )
        unexpected.requestFailures++;
    });
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (url.pathname.includes("/api/v1/")) {
        if (response.url().startsWith(API + "/"))
          responseScans.push(
            response
              .text()
              .then((body) => {
                apiResponsesScanned++;
                if (hasCredentials(body))
                  networkSecretMatches.add("API response");
              })
              .catch(() => undefined),
          );
        if (response.url().startsWith(API + "/")) actualApiRequests++;
        else unexpectedApiOrigins++;
      }
      if (response.status() >= 400 && !controlledError && !expectAuthFailure)
        unexpected.httpFailures++;
      if (url.origin === FRONTEND && /\.(js|css)$/.test(url.pathname))
        assets.add(response.url());
    });
  }
  let connected = false,
    cleanupStatus: Status = "BLOCKED";
  let cleanupCounts = { users: 0, posts: 0, images: 0 };
  let postId = "",
    imageOnlyId = "",
    combinedId = "",
    aId = "",
    bId = "";
  let aToken = "",
    bToken = "";
  let commentPendingVerified = false;
  const uniquePosts = () => [postId, imageOnlyId, combinedId].filter(Boolean);
  const report: Record<string, unknown> = {
    results: statusReport,
    metrics,
    unexpected,
  };
  async function check(
    id: number,
    fn: () => Promise<void>,
    dependencies: number[] = [],
  ) {
    const result = statusReport[id - 1];
    if (dependencies.some((dep) => statusReport[dep - 1].status !== "PASS")) {
      result.note = "Dependency did not pass";
      return;
    }
    const start = performance.now();
    try {
      await fn();
      result.status = "PASS";
    } catch (error) {
      result.status = "FAIL";
      result.note = safeMessage(error);
    }
    result.ms = Math.round(performance.now() - start);
    console.log(JSON.stringify(result));
  }
  const apiGet = (url: string) =>
    guest.request.get(API + url, { timeout: 60000 });
  const postCard = (page: Page) =>
    page
      .locator("article")
      .filter({ has: page.getByText(caption, { exact: true }) });
  async function search(page: Page, value: string) {
    const pending = page.waitForResponse(
      (response) =>
        response.url().startsWith(API + "/posts?") &&
        new URL(response.url()).searchParams.get("q") === value,
    );
    await page.getByPlaceholder("Search posts or usernames").fill(value);
    expect((await pending).ok()).toBeTruthy();
  }
  async function register(page: Page, index: number) {
    await page.goto(FRONTEND + "/signup");
    await page.getByLabel("Username").fill(names[index]);
    await page.getByLabel("Email").fill(emails[index]);
    await page.getByLabel(/^Password/).fill(password);
    await page.getByLabel("Confirm password").fill(password);
    const response = page.waitForResponse(
      (r) =>
        r.url() === API + "/auth/register" && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Sign up" }).click();
    expect((await response).status()).toBe(201);
    await expect(
      page.getByRole("heading", { name: "Social feed" }),
    ).toBeVisible();
    const user = await User.findOne({
      username: names[index],
      email: emails[index],
    }).select("_id");
    expect(Boolean(user)).toBe(true);
    if (index === 0) aId = String(user!._id);
    else bId = String(user!._id);
  }
  async function login(page: Page, index: number) {
    await page.goto(FRONTEND + "/login");
    await page.getByLabel("Email").fill(emails[index]);
    await page.getByLabel(/^Password/).fill(password);
    const response = page.waitForResponse(
      (r) => r.url() === API + "/auth/login" && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Sign in" }).click();
    expect((await response).status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "Social feed" }),
    ).toBeVisible();
    const token = await page.evaluate(() =>
      sessionStorage.getItem("socialloop.token"),
    );
    expect(Boolean(token)).toBe(true);
    if (index === 0) aToken = token!;
    else bToken = token!;
  }
  async function publish(text: string, image: boolean, metric: string) {
    await a.goto(FRONTEND + "/");
    await expect(a.locator('header a[href="/profile"]')).toBeVisible();
    await a.getByPlaceholder("What's on your mind?").fill(text);
    if (image) {
      await a
        .locator("input[type=file]")
        .setInputFiles("e2e/fixtures/weekend-sketch.png");
      await expect(a.getByAltText("Selected image")).toBeVisible();
    }
    const pending = a.waitForResponse(
      (r) => r.url() === API + "/posts" && r.request().method() === "POST",
      { timeout: 90000 },
    );
    const start = performance.now();
    await a.getByRole("button", { name: "Post", exact: true }).click();
    const response = await pending;
    metrics[metric] = Math.round(performance.now() - start);
    expect(response.status()).toBe(201);
    const data = (await response.json()) as {
      _id: string;
      text: string;
      imageUrl?: string;
    };
    expect(data.text === text).toBe(true);
    expect(Boolean(data.imageUrl) === image).toBe(true);
    await expect(a.getByPlaceholder("What's on your mind?")).toHaveValue("");
    await expect(a.getByAltText("Selected image")).toHaveCount(0);
    return data._id;
  }
  async function assertImage(id: string) {
    const post = await Post.findById(id)
      .select("imagePublicId imageUrl")
      .lean();
    expect(
      Boolean(post?.imagePublicId && post.imageUrl?.startsWith("https://")),
    ).toBe(true);
    const asset = await cloudinary.api.resource(post!.imagePublicId!);
    expect(asset.public_id === post!.imagePublicId).toBe(true);
    const response = await fetch(post!.imageUrl!, {
      signal: AbortSignal.timeout(30000),
    });
    expect(response.status).toBe(200);
    expect(
      response.headers.get("content-type")?.startsWith("image/"),
    ).toBeTruthy();
    await response.arrayBuffer();
  }
  try {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    } catch {
      throw new Error("Cleanup database connection unavailable");
    }
    expect(mongoose.connection.db?.databaseName === "socialloop").toBe(true);
    connected = true;
    const db = mongoose.connection.db!;
    const collections = async () =>
      (await db.listCollections().toArray()).map((c) => c.name).sort();
    expect(await collections()).toEqual(["posts", "users"]);
    expect((await cloudinary.api.ping()).status).toBe("ok");
    await check(1, async () => {
      const start = performance.now();
      const feed = guest.waitForResponse(
        (r) =>
          r.url().startsWith(API + "/posts?") && r.request().method() === "GET",
      );
      const navigation = await guest.goto(FRONTEND + "/", {
        waitUntil: "domcontentloaded",
      });
      metrics.frontendDOMContentLoaded_ms = Math.round(
        performance.now() - start,
      );
      expect(navigation?.status()).toBe(200);
      await expect(
        guest.getByRole("heading", { name: "Social feed" }),
      ).toBeVisible();
      expect((await feed).ok()).toBeTruthy();
      metrics.frontendFeedReady_ms = Math.round(performance.now() - start);
      expect(
        await guest.evaluate(() => sessionStorage.getItem("socialloop.token")),
      ).toBeNull();
    });
    await check(2, async () => {
      await register(a, 0);
      await register(b, 1);
    });
    await check(
      3,
      async () => {
        for (const [index, page] of [a, b].entries()) {
          await page.goto(FRONTEND + "/profile");
          await expect(
            page.getByText(emails[index], { exact: true }),
          ).toBeVisible();
          await page.getByRole("button", { name: "Logout" }).click();
          await expect
            .poll(() =>
              page.evaluate(() => sessionStorage.getItem("socialloop.token")),
            )
            .toBeNull();
          await login(page, index);
        }
      },
      [2],
    );
    await check(
      4,
      async () => {
        for (const input of [
          { username: names[0], email: "other_" + suffix + "@example.test" },
          { username: "other_" + suffix, email: emails[0] },
        ]) {
          const result = await guest.request.post(API + "/auth/register", {
            data: { ...input, password },
          });
          expect(result.status()).toBe(409);
        }
      },
      [2],
    );
    await check(
      5,
      async () => {
        expectAuthFailure = true;
        try {
          await guest.goto(FRONTEND + "/login");
          await guest.getByLabel("Email").fill(emails[0]);
          await guest.getByLabel(/^Password/).fill("NotTheCorrectPassword123!");
          await guest.getByRole("button", { name: "Sign in" }).click();
          await expect(guest.getByRole("alert")).toBeVisible();
          expect(
            await guest.evaluate(() =>
              sessionStorage.getItem("socialloop.token"),
            ),
          ).toBeNull();
        } finally {
          expectAuthFailure = false;
        }
      },
      [2],
    );
    await check(
      6,
      async () => {
        await b.goto(FRONTEND + "/profile");
        await b.reload();
        await expect(b.getByText(emails[1], { exact: true })).toBeVisible();
      },
      [3],
    );
    await check(
      7,
      async () => {
        postId = await publish(caption, false, "textPost_ms");
      },
      [3],
    );
    await check(
      8,
      async () => {
        imageOnlyId = await publish("", true, "imagePostUpload_ms");
      },
      [3],
    );
    await check(
      9,
      async () => {
        combinedId = await publish(
          caption + " combined",
          true,
          "combinedPostUpload_ms",
        );
      },
      [3],
    );
    await check(
      10,
      async () => {
        await a.goto(FRONTEND + "/");
        await expect(a.locator('header a[href="/profile"]')).toBeVisible();
        await a.getByRole("button", { name: "Post", exact: true }).click();
        await expect(a.getByText("Add text or an image")).toBeVisible();
        const result = await a.request.post(API + "/posts", {
          headers: { Authorization: "Bearer " + aToken },
          data: { text: " " },
        });
        expect(result.status()).toBe(400);
      },
      [3],
    );
    await check(
      11,
      async () => {
        await assertImage(imageOnlyId);
        await assertImage(combinedId);
      },
      [8, 9],
    );
    await check(
      12,
      async () => {
        await b.goto(FRONTEND + "/");
        await expect(b.locator('header a[href="/profile"]')).toBeVisible();
        await search(b, names[0]);
        await expect(b.locator("article")).toHaveCount(3);
        await expect(postCard(b)).toBeVisible();
      },
      [7, 8, 9, 3],
    );
    await check(
      13,
      async () => {
        await expect(
          postCard(b).getByText(names[0], { exact: true }),
        ).toBeVisible();
      },
      [12],
    );
    await check(
      14,
      async () => {
        for (const [method, label, count] of [
          ["PUT", "Like post", "1 Like"],
          ["DELETE", "Unlike post", "0 Likes"],
        ] as const) {
          const pending = b.waitForResponse(
            (r) =>
              r.url() === API + "/posts/" + postId + "/like" &&
              r.request().method() === method,
          );
          const start = performance.now();
          await postCard(b).getByLabel(label).click();
          expect((await pending).ok()).toBeTruthy();
          metrics[method === "PUT" ? "like_ms" : "unlike_ms"] = Math.round(
            performance.now() - start,
          );
          await expect(
            postCard(b).getByText(count, { exact: true }),
          ).toBeVisible();
        }
      },
      [12],
    );
    await check(
      15,
      async () => {
        const headers = { Authorization: "Bearer " + bToken };
        const responses = await Promise.all(
          Array.from({ length: 5 }, () =>
            b.request.put(API + "/posts/" + postId + "/like", { headers }),
          ),
        );
        expect(responses.every((r) => r.ok())).toBe(true);
        const stored = await Post.findById(postId).lean();
        expect(stored?.likesCount).toBe(1);
        expect(stored?.likes.length).toBe(1);
        expect(
          (
            await b.request.delete(API + "/posts/" + postId + "/like", {
              headers,
            })
          ).ok(),
        ).toBe(true);
        await b.reload();
        await expect(
          postCard(b).getByText("0 Likes", { exact: true }),
        ).toBeVisible();
      },
      [14],
    );
    await check(
      16,
      async () => {
        await optimistic(
          b,
          API + "/posts/" + postId + "/like",
          "PUT",
          () => postCard(b).getByLabel("Like post").click(),
          async () => {
            await expect(
              postCard(b).getByText("1 Like", { exact: true }),
            ).toBeVisible();
            expect((await Post.findById(postId).lean())?.likesCount).toBe(0);
          },
          "optimisticLike",
        );
      },
      [15],
    );
    await check(
      17,
      async () => {
        await postCard(b).getByRole("link", { name: "0 Comments" }).click();
        await expect(b.getByText("Be the first to comment.")).toBeVisible();
        await b.getByLabel("Write a comment").fill(commentText);
        await optimistic(
          b,
          API + "/posts/" + postId + "/comments",
          "POST",
          () => b.getByLabel("Send comment").click(),
          async () => {
            await expect(
              b.getByText(commentText, { exact: true }),
            ).toBeVisible();
            await expect(b.getByText("Sending...")).toBeVisible();
            expect((await Post.findById(postId).lean())?.commentsCount).toBe(0);
            commentPendingVerified = true;
          },
          "optimisticComment",
        );
        await expect(b.getByText(commentText, { exact: true })).toBeVisible();
      },
      [16],
    );
    await check(
      18,
      async () => {
        const stored = await Post.findById(postId).lean();
        expect(stored?.comments[0]?.username === names[1]).toBe(true);
        await expect(
          b.locator(".comment").getByText(names[1], { exact: true }),
        ).toBeVisible();
      },
      [17],
    );
    await check(
      19,
      async () => {
        expect(commentPendingVerified).toBe(true);
      },
      [17],
    );
    await check(
      20,
      async () => {
        await b.reload();
        await expect(b.getByText(commentText, { exact: true })).toBeVisible();
        await expect(b.getByText("Liked by " + names[1])).toBeVisible();
      },
      [17],
    );
    await check(
      21,
      async () => {
        await b.goto(FRONTEND + "/");
        await search(b, names[0]);
        await expect(b.locator("article")).toHaveCount(3);
        await search(b, caption + " combined");
        await expect(b.locator("article")).toHaveCount(1);
        await expect(
          b.getByText(caption + " combined", { exact: true }),
        ).toBeVisible();
      },
      [12],
    );
    await check(
      22,
      async () => {
        const seen = new Set<string>();
        let cursor: string | undefined;
        for (let index = 0; index < 3; index++) {
          const response = await guest.request.get(API + "/posts", {
            params: { q: names[0], limit: 1, ...(cursor ? { cursor } : {}) },
          });
          expect(response.ok()).toBe(true);
          const data = (await response.json()) as {
            items: { _id: string }[];
            nextCursor: string | null;
          };
          expect(data.items.length).toBe(1);
          expect(seen.has(data.items[0]._id)).toBe(false);
          seen.add(data.items[0]._id);
          expect(Boolean(data.nextCursor)).toBe(index < 2);
          cursor = data.nextCursor ?? undefined;
        }
        expect([...seen].sort()).toEqual(uniquePosts().sort());
        const pattern = API + "/posts?*";
        const handler = async (route: Route) => {
          const url = new URL(route.request().url());
          if (url.searchParams.get("q") === names[0])
            url.searchParams.set("limit", "1");
          await route.continue({ url: url.toString() });
        };
        await b.route(pattern, handler);
        try {
          await b.goto(FRONTEND + "/");
          await search(b, names[0]);
          await expect(b.locator("article")).toHaveCount(1);
          for (let count = 2; count <= 3; count++) {
            await b.getByRole("button", { name: "Load more" }).click();
            await expect(b.locator("article")).toHaveCount(count);
          }
          await expect(
            b.getByRole("button", { name: "Load more" }),
          ).toHaveCount(0);
        } finally {
          await b.unroute(pattern, handler);
        }
      },
      [12],
    );
    await check(
      23,
      async () => {
        await b.goto(FRONTEND + "/");
        await search(b, names[0]);
        for (const [label, sort] of [
          ["Most liked", "liked"],
          ["Most commented", "commented"],
        ]) {
          const pending = b.waitForResponse(
            (r) =>
              r.url().startsWith(API + "/posts?") &&
              new URL(r.url()).searchParams.get("sort") === sort,
          );
          await b.getByText(label, { exact: false }).click();
          expect((await pending).ok()).toBe(true);
          await expect(
            b.locator("article").first().getByText(caption, { exact: true }),
          ).toBeVisible();
        }
      },
      [20, 21],
    );
    await check(
      24,
      async () => {
        await postCard(b).getByRole("link", { name: "1 Comment" }).click();
        await expect(
          b.getByRole("heading", { name: "Conversation" }),
        ).toBeVisible();
        await expect(b.getByText(caption, { exact: true })).toBeVisible();
      },
      [23],
    );
    await check(
      25,
      async () => {
        await a.goto(FRONTEND + "/profile");
        await expect(a.getByText(emails[0], { exact: true })).toBeVisible();
        await expect(a.getByText("3 posts", { exact: true })).toBeVisible();
        await expect(a.getByText("1 likes", { exact: true })).toBeVisible();
        await expect(a.getByText("1 comments", { exact: true })).toBeVisible();
      },
      [20],
    );
    await check(
      26,
      async () => {
        const before = await b.evaluate(
          () => getComputedStyle(document.body).backgroundColor,
        );
        await b.getByLabel("Toggle theme").click();
        const after = await b.evaluate(
          () => getComputedStyle(document.body).backgroundColor,
        );
        expect(before !== after).toBe(true);
        const stored = await b.evaluate(() =>
          localStorage.getItem("socialloop.theme"),
        );
        await b.reload();
        expect(
          await b.evaluate(() => localStorage.getItem("socialloop.theme")),
        ).toBe(stored);
        await b.getByLabel("Toggle theme").click();
      },
      [24],
    );
    await check(
      27,
      async () => {
        for (const [url, heading] of [
          ["/explore", "Explore"],
          ["/post/" + postId, "Conversation"],
          ["/profile", "Your profile"],
        ]) {
          expect((await b.goto(FRONTEND + url))?.status()).toBe(200);
          await expect(
            b.getByRole("heading", { name: heading, exact: true }),
          ).toBeVisible();
          expect((await b.reload())?.status()).toBe(200);
          await expect(
            b.getByRole("heading", { name: heading, exact: true }),
          ).toBeVisible();
        }
      },
      [7, 3],
    );
    await check(
      28,
      async () => {
        const requests = [
          guest.request.post(API + "/posts", {
            data: { text: "unauthorized " + suffix },
          }),
          guest.request.put(API + "/posts/" + postId + "/like"),
          guest.request.post(API + "/posts/" + postId + "/comments", {
            data: { text: "unauthorized" },
          }),
        ];
        const responses = await Promise.all(requests);
        expect(responses.every((r) => r.status() === 401)).toBe(true);
        expect(
          (
            await b.request.delete(API + "/posts/" + postId, {
              headers: { Authorization: "Bearer " + bToken },
            })
          ).status(),
        ).toBe(404);
        const stored = await Post.findById(postId).lean();
        expect(stored?.likesCount).toBe(1);
        expect(stored?.commentsCount).toBe(1);
      },
      [20],
    );
    await check(
      29,
      async () => {
        const headers = { Authorization: "Bearer " + aToken };
        const bad = await a.request.post(API + "/posts", {
          headers,
          multipart: {
            image: {
              name: "fake.png",
              mimeType: "image/png",
              buffer: Buffer.from("invalid PNG"),
            },
          },
        });
        expect(bad.status()).toBe(400);
        const large = await a.request.post(API + "/posts", {
          headers,
          multipart: {
            image: {
              name: "oversized.png",
              mimeType: "image/png",
              buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
            },
          },
        });
        expect([400, 413].includes(large.status())).toBe(true);
        expect(
          (
            await a.request.post(API + "/posts/" + postId + "/comments", {
              headers,
              data: { text: " " },
            })
          ).status(),
        ).toBe(400);
        expect((await apiGet("/posts/invalid-id")).status()).toBe(400);
        await a.goto(FRONTEND + "/");
        await a.locator("input[type=file]").setInputFiles({
          name: "invalid.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("invalid"),
        });
        await expect(a.getByRole("alert")).toBeVisible();
      },
      [7, 3],
    );
    await check(
      30,
      async () => {
        for (const width of [390, 768, 1024, 1440]) {
          await b.setViewportSize({ width, height: 900 });
          await b.goto(FRONTEND + "/");
          await expect(
            b.getByRole("heading", { name: "Social feed" }),
          ).toBeVisible();
          expect(
            await b.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true);
        }
      },
      [3],
    );
    await check(
      31,
      async () => {
        await b.setViewportSize({ width: 390, height: 900 });
        await b.goto(FRONTEND + "/");
        const nav = b.locator(".mobile-nav");
        await expect(nav).toBeVisible();
        await nav.getByRole("link", { name: "Explore" }).click();
        await expect(b.getByRole("heading", { name: "Explore" })).toBeVisible();
        await nav.getByRole("link", { name: "Profile" }).click();
        await expect(
          b.getByRole("heading", { name: "Your profile" }),
        ).toBeVisible();
        await nav.getByRole("link", { name: "Feed" }).click();
        await expect(
          b.getByRole("heading", { name: "Social feed" }),
        ).toBeVisible();
        await b.getByLabel("Create a post").click();
        await expect(b.getByPlaceholder("What's on your mind?")).toBeVisible();
      },
      [30],
    );
    await check(
      33,
      async () => {
        const pattern = API + "/posts?*";
        const hold = gate();
        const slow = async (route: Route) => {
          await hold.promise;
          await route.continue();
        };
        await guest.route(pattern, slow);
        const pending = guest.waitForResponse((r) =>
          r.url().startsWith(API + "/posts?"),
        );
        try {
          await guest.goto(FRONTEND + "/");
          await expect(guest.locator(".MuiSkeleton-root")).toBeVisible();
        } finally {
          hold.release();
          await pending.catch(() => undefined);
          await guest.unroute(pattern, slow);
        }
        await search(guest, "no_results_" + suffix);
        await expect(guest.getByText("No posts yet")).toBeVisible();
        controlledError = true;
        const fail = async (route: Route) => route.abort("failed");
        await guest.route(pattern, fail);
        try {
          await guest.goto(FRONTEND + "/");
          await expect(
            guest.getByRole("button", { name: "Retry" }),
          ).toBeVisible({ timeout: 30000 });
        } finally {
          await guest.unroute(pattern, fail);
          controlledError = false;
        }
        await guest.getByRole("button", { name: "Retry" }).click();
        await expect(guest.getByRole("button", { name: "Retry" })).toHaveCount(
          0,
        );
      },
      [1],
    );
    await check(34, async () => {
      expect(await collections()).toEqual(["posts", "users"]);
    });
    await check(
      35,
      async () => {
        const stored = await Post.findById(postId).lean();
        expect(
          stored?.username === names[0] && String(stored?.authorId) === aId,
        ).toBe(true);
        expect(stored?.likesCount).toBe(1);
        expect(stored?.commentsCount).toBe(1);
        expect(
          stored?.likes[0]?.username === names[1] &&
            String(stored?.likes[0]?.userId) === bId,
        ).toBe(true);
        expect(
          stored?.comments[0]?.username === names[1] &&
            String(stored?.comments[0]?.userId) === bId,
        ).toBe(true);
      },
      [20],
    );
    await check(
      36,
      async () => {
        await b.goto(FRONTEND + "/");
        await search(b, names[0]);
        await expect(b.getByAltText("Post attachment")).toHaveCount(2);
        await b.reload();
        await search(b, names[0]);
        await expect(b.getByAltText("Post attachment")).toHaveCount(2);
        for (const locator of await b.getByAltText("Post attachment").all()) {
          await locator.scrollIntoViewIfNeeded();
          await expect
            .poll(() =>
              locator.evaluate(
                (img) =>
                  (img as HTMLImageElement).complete &&
                  (img as HTMLImageElement).naturalWidth > 0,
              ),
            )
            .toBe(true);
        }
        await assertImage(imageOnlyId);
        await assertImage(combinedId);
      },
      [11, 12],
    );
    await check(32, async () => {
      expect(unexpected).toEqual({
        pageErrors: 0,
        consoleErrors: 0,
        httpFailures: 0,
        requestFailures: 0,
      });
      expect(actualApiRequests > 0 && unexpectedApiOrigins === 0).toBe(true);
    });

    await Promise.allSettled(responseScans);
    for (const asset of assets) {
      const response = await fetch(asset, {
        signal: AbortSignal.timeout(20000),
      });
      const body = await response.text();
      if (
        sensitive.some((value) => body.includes(value)) ||
        /mongodb\+srv:\/\/|cloudinary:\/\//.test(body)
      )
        networkSecretMatches.add("frontend bundle");
    }
    report.frontendAssetSecurity = {
      assetsScanned: assets.size,
      credentialMatches: networkSecretMatches.size,
      apiResponsesScanned,
      actualApiRequests,
      unexpectedApiOrigins,
    };
    expect(networkSecretMatches.size).toBe(0);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    if (connected) {
      try {
        const identities = names.map((username, index) => ({
          username,
          email: emails[index],
        }));
        const users = await User.find({ $or: identities }).select("_id");
        const ids = users.map((user) => user._id);
        const posts = await Post.find({ authorId: { $in: ids } }).select(
          "_id imagePublicId",
        );
        for (const post of posts)
          if (post.imagePublicId) {
            await removeAndVerifyCloudImage(post.imagePublicId);
            cleanupCounts.images++;
          }
        await Post.deleteMany({
          _id: { $in: posts.map((post) => post._id) },
          authorId: { $in: ids },
        });
        await User.deleteMany({ _id: { $in: ids }, $or: identities });
        cleanupCounts = {
          ...cleanupCounts,
          users: users.length,
          posts: posts.length,
        };
        cleanupStatus =
          (await User.countDocuments({ $or: identities })) === 0 &&
          (await Post.countDocuments({ authorId: { $in: ids } })) === 0
            ? "PASS"
            : "FAIL";
        report.collectionsAfterCleanup = (
          await mongoose.connection.db!.listCollections().toArray()
        )
          .map((collection) => collection.name)
          .sort();
      } catch {
        cleanupStatus = "FAIL";
      } finally {
        await mongoose.disconnect();
      }
    }
    report.cleanup = { status: cleanupStatus, ...cleanupCounts, suffix };
    await mkdir(path.resolve("../.dist"), { recursive: true });
    await writeFile(
      path.resolve("../.dist/production-acceptance.json"),
      JSON.stringify(report, null, 2),
    );
    console.log(
      JSON.stringify({
        counts: Object.fromEntries(
          ["PASS", "FAIL", "SKIP", "BLOCKED"].map((status) => [
            status,
            statusReport.filter((result) => result.status === status).length,
          ]),
        ),
        metrics,
        unexpected,
        cleanup: { status: cleanupStatus, ...cleanupCounts },
        assets: report.frontendAssetSecurity,
      }),
    );
  }
  expect(cleanupStatus).toBe("PASS");
  expect(
    statusReport
      .filter((result) => result.status !== "PASS")
      .map((result) => result.id),
  ).toEqual([]);
});

import { test, expect } from "@playwright/test";
test("two independent users share and interact with posts", async ({
  browser,
}) => {
  const a = await browser.newContext(),
    b = await browser.newContext();
  const pageA = await a.newPage(),
    pageB = await b.newPage();
  async function register(page: typeof pageA, name: string) {
    await page.goto("/signup");
    await page.getByLabel("Username").fill(name);
    await page.getByLabel("Email").fill(name + "@example.test");
    await page.getByLabel(/^Password/).fill("Password123!");
    await page.getByLabel("Confirm password").fill("Password123!");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(
      page.getByRole("heading", { name: "Social feed" }),
    ).toBeVisible();
  }
  await register(pageA, "alice");
  await pageA.getByPlaceholder("What's on your mind?").fill("Hello from Alice");
  await pageA.getByRole("button", { name: "Post", exact: true }).click();
  await expect(pageA.getByText("Hello from Alice")).toBeVisible();
  for (const caption of ["", "A little weekend landscape sketch"]) {
    await pageA
      .locator("input[type=file]")
      .setInputFiles("e2e/fixtures/weekend-sketch.png");
    if (caption)
      await pageA.getByPlaceholder("What's on your mind?").fill(caption);
    await pageA.getByRole("button", { name: "Post", exact: true }).click();
    await expect(pageA.getByAltText("Selected image")).toHaveCount(0);
  }
  await register(pageB, "bob");
  await expect(pageB.getByAltText("Post attachment")).toHaveCount(2);
  const post = pageB.locator("article").filter({ hasText: "Hello from Alice" });
  await expect(post).toBeVisible();
  await post.getByLabel("Like post").click();
  await expect(post.getByText("1 Like")).toBeVisible();
  await post.getByRole("link", { name: "0 Comments" }).click();
  await pageB.getByLabel("Write a comment").fill("Nice to meet you");
  await pageB.getByLabel("Send comment").click();
  await expect(pageB.getByText("Nice to meet you")).toBeVisible();
  await pageB.reload();
  await expect(pageB.getByText("Nice to meet you")).toBeVisible();
  await expect(pageB.getByText("Liked by bob")).toBeVisible();
  const postId = pageB.url().split("/").at(-1);
  const token = await pageB.evaluate(() =>
    sessionStorage.getItem("socialloop.token"),
  );
  const unauthorized = await pageB.request.delete(
    "http://127.0.0.1:4001/api/v1/posts/" + postId,
    { headers: { Authorization: "Bearer " + token } },
  );
  expect(unauthorized.status()).toBe(404);
  await pageB.setViewportSize({ width: 390, height: 900 });
  if (process.env.CAPTURE_APP_SCREENSHOTS === "true")
    await pageB.screenshot({
      path: "../docs/screenshots/conversation-390.png",
    });
  for (const width of [390, 768, 1024, 1440]) {
    await pageB.setViewportSize({ width, height: 900 });
    await pageB.goto("/");
    await expect(pageB.getByText("Hello from Alice")).toBeVisible();
    expect(
      await pageB.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    if (
      process.env.CAPTURE_APP_SCREENSHOTS === "true" &&
      (width === 390 || width === 1440)
    )
      await pageB.screenshot({
        path: "../docs/screenshots/feed-" + width + ".png",
        fullPage: width === 1440,
      });
  }
  const guest = await browser.newPage();
  await guest.goto("/");
  await expect(guest.getByText("Hello from Alice")).toBeVisible();
  await guest.close();
  await a.close();
  await b.close();
});

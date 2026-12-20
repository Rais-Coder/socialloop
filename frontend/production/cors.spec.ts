import { test, expect } from "@playwright/test";

test("production CORS rejects an unapproved browser origin", async ({
  browser,
}) => {
  const page = await browser.newPage();
  await page.route("https://untrusted.example/", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html><body>CORS probe</body></html>",
    }),
  );
  await page.goto("https://untrusted.example/");
  const result = await page.evaluate(async () => {
    try {
      await fetch("https://socialloop-api.onrender.com/api/v1/posts?limit=1", {
        headers: { Authorization: "Bearer invalid-cors-probe" },
      });
      return "readable";
    } catch {
      return "blocked";
    }
  });
  expect(result).toBe("blocked");
  await page.close();
});

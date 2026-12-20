import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("production build renders under the proposed Vercel security headers", async ({
  page,
}) => {
  const config = JSON.parse(await readFile("vercel.json", "utf8")) as {
    headers: { headers: { key: string; value: string }[] }[];
  };
  const headers = Object.fromEntries(
    config.headers[0].headers.map((header) => [header.key, header.value]),
  );
  const dist = path.resolve("dist");
  const origin = "https://socialloop-header-regression.test";
  const errors: string[] = [];
  page.on("pageerror", () => errors.push("page error"));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /content security policy|refused to/i.test(message.text())
    )
      errors.push("CSP error");
  });
  await page.route(origin + "/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/v1/")) {
      const response = await route.fetch({
        url: "http://127.0.0.1:4001" + url.pathname + url.search,
      });
      await route.fulfill({ response });
      return;
    }
    const file = path.resolve(
      dist,
      url.pathname === "/" ? "index.html" : "." + url.pathname,
    );
    if (!file.startsWith(dist + path.sep)) return route.abort();
    const ext = path.extname(file);
    const type =
      ext === ".js"
        ? "application/javascript"
        : ext === ".css"
          ? "text/css"
          : ext === ".html"
            ? "text/html"
            : "application/octet-stream";
    await route.fulfill({
      status: 200,
      headers: { ...headers, "Content-Type": type },
      body: await readFile(file),
    });
  });
  await page.goto(origin + "/");
  await expect(
    page.getByRole("heading", { name: "Social feed" }),
  ).toBeVisible();
  await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
  await page.getByLabel("Toggle theme").click();
  expect(
    await page.evaluate(() => localStorage.getItem("socialloop.theme")),
  ).toBe("light");
  expect(errors).toEqual([]);
});

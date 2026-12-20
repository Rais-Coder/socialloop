import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./production",
  testMatch: [
    "**/acceptance.spec.ts",
    "**/cors.spec.ts",
    "**/session-race.spec.ts",
  ],
  timeout: 480000,
  workers: 1,
  expect: { timeout: 20000 },
  use: {
    baseURL: "https://socialloop-demo.vercel.app",
    trace: "off",
    screenshot: "off",
    video: "off",
    launchOptions: { args: ["--disable-dev-shm-usage"] },
  },
});

import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  timeout: 90000,
  use: { baseURL: "http://localhost:5173" },
  webServer: [
    {
      command: "npm run dev -- --host 127.0.0.1",
      url: "http://localhost:5173",
      reuseExistingServer: false,
    },
    {
      command: "npm run test:server",
      cwd: "../backend",
      url: "http://localhost:4000/health",
      reuseExistingServer: false,
      timeout: 120000,
    },
  ],
});

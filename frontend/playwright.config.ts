import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  timeout: 90000,
  use: { baseURL: "http://127.0.0.1:5174" },
  webServer: [
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5174 --strictPort",
      url: "http://127.0.0.1:5174",
      env: { VITE_API_URL: "http://127.0.0.1:4001/api/v1" },
      reuseExistingServer: false,
    },
    {
      command: "npm run test:server",
      cwd: "../backend",
      url: "http://127.0.0.1:4001/health",
      reuseExistingServer: false,
      timeout: 120000,
    },
  ],
});

import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./real-service",
  timeout: 180000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5175",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5175 --strictPort",
    url: "http://127.0.0.1:5175",
    reuseExistingServer: false,
    env: { VITE_API_URL: "http://127.0.0.1:4002/api/v1" },
  },
});

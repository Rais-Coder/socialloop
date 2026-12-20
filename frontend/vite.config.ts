import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api/v1": "http://localhost:4000" } },
  test: { include: ["tests/**/*.test.tsx"] },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          mui: ["@mui/material", "@mui/icons-material"],
          query: ["@tanstack/react-query", "axios"],
        },
      },
    },
  },
});

import "dotenv/config";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 20_000,
  // Microsoft Edge comes with Windows, so no browser download is needed.
  use: { baseURL: "http://localhost:3100", channel: "msedge" },
  // Tests the production build, on its own port so "npm run dev" can stay open.
  webServer: {
    command: "npm run build && npm start -- -p 3100",
    url: "http://localhost:3100/login",
    timeout: 120_000,
  },
});

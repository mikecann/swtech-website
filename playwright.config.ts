import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: process.env.TEST_BASE_URL || "http://localhost:8787" },
  workers: 2,
  reporter: "list",
});

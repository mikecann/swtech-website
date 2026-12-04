import { defineConfig } from "astro/config";
export default defineConfig({
  output: "static",
  trailingSlash: "always",
  // Keep canonical URLs and the sitemap stable across local and deployed builds.
  site: process.env.SITE_URL || "https://swtech.au",
});

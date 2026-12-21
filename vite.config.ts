import { defineConfig } from "vite";
export default defineConfig({
  build: { rolldownOptions: { input: ["index.html", "pitch.html"] } },
  server: {
    allowedHosts: process.env.CODEX_PREVIEW_HOST
      ? [process.env.CODEX_PREVIEW_HOST]
      : [],
  },
});

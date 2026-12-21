import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "/SBI/" : "/",
  plugins:
    mode === "pages"
      ? [
          {
            name: "saath-pages-public-paths",
            enforce: "pre" as const,
            transform(code: string, id: string) {
              if (!id.endsWith(".tsx")) return;
              return code.replace(
                /"\/(?!api\/)(?=[a-zA-Z0-9-]+\.(?:html|csv|svg|webp)"|#pilot")/g,
                '"/SBI/',
              );
            },
          },
        ]
      : [],
  build: { rolldownOptions: { input: ["index.html", "pitch.html"] } },
  server: {
    allowedHosts: process.env.CODEX_PREVIEW_HOST
      ? [process.env.CODEX_PREVIEW_HOST]
      : [],
  },
}));

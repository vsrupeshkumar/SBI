// Package the job-switch flow without the household API or a service worker.
import { build } from "vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const result = await build({
  configFile: false,
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    write: false,
    lib: { entry: "src/offline.tsx", name: "Saath", formats: ["iife"] },
  },
});
if (!Array.isArray(result) || result.length !== 1)
  throw Error("Expected one offline bundle");
const files = result[0].output;
const script = files.find((f) => f.type === "chunk");
const styles = files.find(
  (f) => f.type === "asset" && f.fileName.endsWith(".css"),
);
if (!script || styles?.type !== "asset")
  throw Error("Missing offline bundle or styles");
function embed(source: string) {
  return source.replace(
    /\/(saath\.svg|first-job\.webp|munnar\.webp|objects\.webp)/g,
    (_, file: string) => {
      const mime = file.endsWith("svg") ? "svg+xml" : "webp";
      return (
        "data:image/" +
        mime +
        ";base64," +
        readFileSync("public/" + file, "base64")
      );
    },
  );
}
const notices = ["dm-sans", "newsreader", "noto-sans-devanagari"]
  .map((font) => "public/licenses/" + font + ".txt")
  .concat(
    ["react", "react-dom", "scheduler", "lucide-react"].map(
      (pkg) => "node_modules/" + pkg + "/LICENSE",
    ),
  )
  .map((path) => readFileSync(path, "utf8"))
  .join("\n")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;");
const html = `<!doctype html><html lang="en-IN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">
<title>Saath · Offline</title>
<style id="saath-style">${embed(String(styles.source))}</style></head><body>
<div id="root"></div><noscript>Enable JavaScript to use Saath.</noscript>
<details id="saath-licenses" style="padding:16px"><summary>Licenses</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${notices}</pre></details>
<script type="application/json" id="saath-data"></script>
<script id="saath-app">${embed(script.code).replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/Saath-offline.html", html);
writeFileSync(
  "dist/Saath-guide.html",
  html.replace(
    '<div id="root"></div>',
    '<div id="root" data-guide="true"></div>',
  ),
);

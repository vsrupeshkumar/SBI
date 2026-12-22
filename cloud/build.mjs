import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  cpSync,
} from "node:fs";
import { build } from "esbuild";
const assets = {};
for (const file of [
  "index.html",
  "pitch.html",
  "methods.html",
  "PITCH.md",
  "RESEARCH.md",
  ...readdirSync("dist/assets").map((f) => "assets/" + f),
]) {
  const ext = file.split(".").at(-1);
  const mime = {
    js: "application/javascript",
    css: "text/css",
    html: "text/html",
    md: "text/markdown",
  }[ext];
  if (mime)
    assets["/" + file] = [
      readFileSync((ext === "md" ? "docs/" : "dist/") + file, "utf8"),
      mime + "; charset=utf-8",
    ];
}
writeFileSync("cloud/assets.json", JSON.stringify(assets));
await build({
  entryPoints: ["cloud/worker.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  minify: true,
  outfile: "dist/server/index.js",
});
mkdirSync("dist/.openai", { recursive: true });
cpSync(".openai/hosting.json", "dist/.openai/hosting.json");
cpSync("drizzle", "dist/drizzle", { recursive: true });

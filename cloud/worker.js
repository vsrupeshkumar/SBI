import { api } from "./api";
import assets from "./assets.json";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/")) return api(request, env.DB);
    const item = assets[path === "/" ? "/index.html" : path];
    if (Array.isArray(item))
      return new Response(item[0], {
        headers: {
          "Content-Type": item[1],
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": path.startsWith("/assets/")
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        },
      });
    if (
      /^\/[\w.-]+\.(webp|svg|csv|png|html)$/.test(path) ||
      path.startsWith("/assets/")
    )
      return Response.redirect(
        "https://vsrupeshkumar.github.io/SBI" + path,
        302,
      );
    return new Response("Not found", { status: 404 });
  },
};

import { validPeriod, defaultPeriod } from "../src/domain.js";
import { planPdf } from "./pdf.js";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { exampleProfile, profileSchema, report } from "../src/domain.js";

mkdirSync("data", { recursive: true });
const db = new DatabaseSync(process.env.DB_PATH || "data/saath.sqlite");
db.exec(
  "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS households (id TEXT PRIMARY KEY, profile TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, updated TEXT NOT NULL)",
);
const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  next();
});
app.use(express.json({ limit: "16kb" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.get("X-Saath-Request") !== "1") {
    res.status(403).json({ error: "Request verification required" });
    return;
  }
  const cookies = req.headers.cookie || "";
  let token = cookies.match(
    /(?:^|;\s*)saath_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  if (!token) {
    token = randomBytes(32).toString("hex");
    res.cookie("saath_session", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.SECURE_COOKIE === "1",
      maxAge: 86400000 * 30,
      path: "/",
    });
  }
  const id = createHash("sha256").update(token).digest("hex");
  db.prepare(
    "INSERT OR IGNORE INTO households (id,profile,updated) VALUES (?,?,?)",
  ).run(id, JSON.stringify(exampleProfile), new Date().toISOString());
  res.locals.id = id;
  next();
});
app.get("/api/household", (_req, res) => {
  const row = db
    .prepare("SELECT profile,revision FROM households WHERE id=?")
    .get(res.locals.id)!;
  res.json({
    profile: JSON.parse(String(row.profile)),
    revision: row.revision,
  });
});
app.put("/api/household", (req, res) => {
  const result = profileSchema.safeParse(req.body?.profile);
  if (
    !result.success ||
    !Number.isInteger(req.body?.revision) ||
    req.body.revision < 0
  ) {
    res
      .status(400)
      .json({ error: "Check the household fields and try again." });
    return;
  }
  const updated = db
    .prepare(
      "UPDATE households SET profile=?,revision=revision+1,updated=? WHERE id=? AND revision=?",
    )
    .run(
      JSON.stringify(result.data),
      new Date().toISOString(),
      res.locals.id,
      req.body.revision,
    );
  if (!updated.changes) {
    res.status(409).json({
      error: "This plan changed in another tab. Reload before saving.",
    });
    return;
  }
  res.json({ profile: result.data, revision: req.body.revision + 1 });
});
app.get("/api/report", async (req, res) => {
  const shock = Number(req.query.shock || 0);
  const readMonth = (key: "start" | "end") => {
    const value = req.query[key];
    if (value === undefined) return defaultPeriod[key];
    return typeof value === "string" && /^\d{1,2}$/.test(value)
      ? Number(value)
      : NaN;
  };
  const period = { start: readMonth("start"), end: readMonth("end") };
  if (
    !validPeriod(period) ||
    !Number.isFinite(shock) ||
    shock < 0 ||
    shock > 100
  ) {
    res.status(400).json({ error: "Invalid scenario" });
    return;
  }
  const row = db
    .prepare("SELECT profile, revision FROM households WHERE id=?")
    .get(res.locals.id)!;
  const profile = profileSchema.parse(JSON.parse(String(row.profile)));
  if (
    req.query.revision !== undefined &&
    String(row.revision) !== req.query.revision
  ) {
    res.status(409).json({ error: "Reload the saved plan before exporting." });
    return;
  }
  const prepare = req.query.prepare === "1";
  if (req.query.format === "pdf") {
    const pdf = await planPdf(profile, shock, prepare, period);
    res.type("application/pdf").attachment("saath-family-plan.pdf").send(pdf);
    return;
  }
  res
    .type("text/plain")
    .attachment("saath-family-plan.txt")
    .send(report(profile, shock, prepare, period));
});
app.get("/api/research", (_req, res) =>
  res.download(resolve("docs/RESEARCH.md"), "saath-research.md"),
);
app.get("/api/pitch", (_req, res) =>
  res.download(resolve("docs/PITCH.md"), "saath-pitch.md"),
);
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "Unknown API route" }),
);
if (process.env.NODE_ENV === "production") {
  app.use(express.static(resolve("dist")));
  app.get("/{*path}", (_req, res) => res.sendFile(resolve("dist/index.html")));
} else {
  app.get("/Saath-guide.html", (_req, res) =>
    res.sendFile(resolve("dist/Saath-guide.html")),
  );
  app.get("/Saath-offline.html", (_req, res) =>
    res.sendFile(resolve("dist/Saath-offline.html")),
  );
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    const status =
      typeof err === "object" && err && "status" in err
        ? Number(err.status)
        : 500;
    res.status(status === 400 || status === 413 ? status : 500).json({
      error:
        status === 400
          ? "Invalid JSON"
          : status === 413
            ? "Request too large"
            : "Unable to complete request. Please retry.",
    });
  },
);
app.listen(Number(process.env.PORT || 3000), "0.0.0.0", (error?: Error) => {
  if (error) {
    console.error("Unable to start Saath:", error.message);
    process.exitCode = 1;
    return;
  }
  console.log("Saath listening on port " + (process.env.PORT || 3000));
});

import { Admission } from "./work.js";
import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Express, Response } from "express";
import { z } from "zod";
import { changes, health, undo, type Change } from "../src/history.js";
import { profileSchema, type Profile } from "../src/domain.js";

const revision = z.number().int().nonnegative();
const requestId = z.string().uuid();
const save = z
  .object({ profile: profileSchema, revision, requestId: requestId.optional() })
  .strict();
const preview = z
  .object({
    revision,
    target: revision.positive(),
    fields: z.array(z.string().max(32)).min(1).max(30),
  })
  .strict();
const note = z
  .object({
    target: revision.positive(),
    text: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .refine(
        (s) =>
          !/[\x00-\x1f\x7f]|(?:password|authorization|api[_-]?key)\s*[:=]|PRIVATE KEY/i.test(
            s,
          ),
      ),
    reply: revision.positive().optional(),
    requestId,
  })
  .strict();
class Rejected extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
function check(
  ok: unknown,
  message = "This plan changed in another tab. Reload before saving.",
): asserts ok {
  if (!ok) throw new Rejected(409, message);
}
function valid<T>(schema: z.ZodType<T>, body: unknown) {
  const r = schema.safeParse(body);
  if (!r.success)
    throw new Rejected(400, "Check the household fields and try again.");
  return r.data;
}
export function history(app: Express, db: DatabaseSync) {
  db.exec(`PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS revisions(owner TEXT,rev INTEGER,at TEXT,delta TEXT,source INTEGER,request TEXT,PRIMARY KEY(owner,rev),UNIQUE(owner,request));
 CREATE TABLE IF NOT EXISTS previews(owner TEXT PRIMARY KEY,token TEXT,expires INTEGER,payload TEXT);
 CREATE TABLE IF NOT EXISTS notes(owner TEXT,rev INTEGER,id INTEGER,body TEXT,parent INTEGER,request TEXT,PRIMARY KEY(owner,rev,id), UNIQUE(owner,request));
 CREATE TABLE IF NOT EXISTS watches(owner TEXT,field TEXT,PRIMARY KEY(owner,field));`);
  const admission = new Admission();
  app.use("/api/history", (req, res, next) => {
    const delay = admission.take(res.locals.id);
    if (delay) {
      res
        .set("Retry-After", String(delay))
        .status(429)
        .json({ error: "Please retry in " + delay + " seconds." });
      return;
    }
    next();
  });
  function current(owner: string) {
    const row = db
      .prepare("SELECT profile,revision FROM households WHERE id=?")
      .get(owner)!;
    return {
      profile: profileSchema.parse(JSON.parse(String(row.profile))),
      revision: Number(row.revision),
    };
  }
  function transaction(res: Response, run: (owner: string) => unknown) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = run(res.locals.id);
      db.exec("COMMIT");
      res.json(result);
    } catch (err) {
      db.exec("ROLLBACK");
      if (err instanceof Rejected)
        res.status(err.status).json({ error: err.message });
      else throw err;
    }
  }
  function record(
    owner: string,
    prior: ReturnType<typeof current>,
    profile: Profile,
    source?: number,
    request?: string,
  ) {
    const delta = changes(prior.profile, profile),
      at = new Date().toISOString(),
      rev = prior.revision + 1;
    check(
      db
        .prepare(
          "UPDATE households SET profile=?,revision=?,updated=? WHERE id=? AND revision=?",
        )
        .run(JSON.stringify(profile), rev, at, owner, prior.revision).changes,
    );
    db.prepare("INSERT INTO revisions VALUES(?,?,?,?,?,?)").run(
      owner,
      rev,
      at,
      JSON.stringify(delta),
      source ?? null,
      request ?? null,
    );
    db.prepare("DELETE FROM previews WHERE owner=?").run(owner);
    const watched = new Set(
      db
        .prepare("SELECT field FROM watches WHERE owner=?")
        .all(owner)
        .map((r) => r.field),
    );
    return {
      profile,
      revision: rev,
      alerts: delta.filter((e) => watched.has(e.field)).map((e) => e.field),
    };
  }
  app.put("/api/household", (req, res) =>
    transaction(res, (owner) => {
      const input = valid(save, req.body),
        prior = current(owner);
      if (input.requestId) {
        const cached = db
          .prepare("SELECT rev FROM revisions WHERE owner=? AND request=?")
          .get(owner, input.requestId);
        if (cached) {
          check(
            cached.rev === input.revision + 1 &&
              prior.revision === cached.rev &&
              changes(prior.profile, input.profile).length === 0,
          );
          return prior;
        }
      }
      check(prior.revision === input.revision);
      return record(owner, prior, input.profile, undefined, input.requestId);
    }),
  );
  function project(owner: string, input: z.infer<typeof preview>) {
    const prior = current(owner);
    check(prior.revision === input.revision);
    const row = db
      .prepare("SELECT delta FROM revisions WHERE owner=? AND rev=?")
      .get(owner, input.target);
    check(row, "Unknown revision.");
    const delta: Change[] = JSON.parse(String(row.delta));
    const selected = delta.filter((d) => input.fields.includes(d.field));
    check(
      selected.length === input.fields.length,
      "Select distinct fields from this revision.",
    );
    const later = new Set<string>();
    for (const r of db
      .prepare(
        "SELECT DISTINCT json_extract(j.value,'$.field') AS field FROM revisions,json_each(revisions.delta) j WHERE owner=? AND rev>?",
      )
      .iterate(owner, input.target))
      later.add(String(r.field));
    const result = undo(prior.profile, selected, later);
    return { prior, ...result };
  }
  app.get("/api/history", (req, res) => {
    const owner = res.locals.id;
    const before = req.query.before ?? String(Number.MAX_SAFE_INTEGER);
    if (
      typeof before !== "string" ||
      !/^\d+$/.test(before) ||
      !Number.isSafeInteger(Number(before))
    )
      return res.status(400).json({ error: "Invalid cursor." });
    const watches = db
      .prepare("SELECT field FROM watches WHERE owner=? ORDER BY field")
      .all(owner)
      .map((r) => String(r.field));
    const rows = db
      .prepare(
        "SELECT rev,at,delta,source FROM revisions WHERE owner=? AND rev<? ORDER BY rev DESC LIMIT 11",
      )
      .all(owner, Number(before));
    const comments = db.prepare(
      "SELECT id,body,parent FROM notes WHERE owner=? AND rev=? ORDER BY id",
    );
    const items = rows.slice(0, 10).map(({ rev, at, delta, source }) => {
      const edits: Change[] = JSON.parse(String(delta));
      return {
        rev,
        at,
        source,
        edits,
        watched: edits.some((e) => watches.includes(e.field)),
        notes: comments.all(owner, rev),
      };
    });
    const top = db
      .prepare(
        "SELECT json_extract(j.value,'$.field') as field,count(*) AS edits FROM revisions,json_each(delta) j WHERE owner=? GROUP BY field ORDER BY edits DESC,field LIMIT 3",
      )
      .all(owner);
    res.json({
      items,
      watches,
      top,
      next: rows.length > 10 ? items.at(-1)?.rev : null,
    });
  });
  app.post("/api/history/watch", (req, res) =>
    transaction(res, (owner) => {
      const { field, on } = valid(
        z.object({ field: z.string(), on: z.boolean() }).strict(),
        req.body,
      );
      check(
        db
          .prepare(
            "SELECT 1 FROM revisions,json_each(delta) j WHERE owner=? AND json_extract(j.value,'$.field')=? LIMIT 1",
          )
          .get(owner, field),
        "Unknown field.",
      );
      db.prepare(
        on
          ? "INSERT OR IGNORE INTO watches VALUES(?,?)"
          : "DELETE FROM watches WHERE owner=? AND field=?",
      ).run(owner, field);
      return { field, on };
    }),
  );
  app.post("/api/history/notes", (req, res) =>
    transaction(res, (owner) => {
      const n = valid(note, req.body);
      const found = db
        .prepare("SELECT * FROM notes WHERE owner=? AND request=?")
        .get(owner, n.requestId);
      if (found) {
        check(
          found.rev === n.target &&
            found.body === n.text &&
            found.parent === (n.reply ?? null),
        );
        return { id: found.id };
      }
      check(
        db
          .prepare("SELECT 1 FROM revisions WHERE owner=? AND rev=?")
          .get(owner, n.target),
        "Unknown revision.",
      );
      const id =
        Number(
          db
            .prepare("SELECT count(*) AS n FROM notes WHERE owner=? AND rev=?")
            .get(owner, n.target)!.n,
        ) + 1;
      check(
        id <= 32 && (!n.reply || n.reply < id),
        "Invalid reply or thread full.",
      );
      db.prepare("INSERT INTO notes VALUES(?,?,?,?,?,?)").run(
        owner,
        n.target,
        id,
        n.text,
        n.reply ?? null,
        n.requestId,
      );
      return { id };
    }),
  );
  app.post("/api/history/preview", (req, res) =>
    transaction(res, (owner) => {
      const input = valid(preview, req.body);
      const { prior, profile, conflicts } = project(owner, input);
      db.prepare("DELETE FROM previews WHERE owner=?").run(owner);
      if (conflicts.length) return { conflicts };
      const token = randomBytes(18).toString("base64url"),
        expires = Date.now() + 300000;
      db.prepare("INSERT INTO previews VALUES(?,?,?,?)").run(
        owner,
        token,
        expires,
        JSON.stringify(input),
      );
      const before = health(prior.profile),
        after = health(profile);
      const actions = [
        {
          kind: "reserve",
          amount: after.shortfall,
          increase: after.shortfall - before.shortfall,
        },
        { kind: "cover", amount: after.gap, increase: after.gap - before.gap },
      ].filter((row) => row.amount > 0);
      const preference =
        Number.parseInt(owner.slice(0, 2), 16) < 128 ? "deadline" : "largest";
      actions.sort(
        (a, b) =>
          Number(b.increase > 0) - Number(a.increase > 0) ||
          (preference === "largest" ? b.amount - a.amount : 0),
      );
      return { conflicts, token, expires, before, after, actions, preference };
    }),
  );
  app.post("/api/history/apply", (req, res) =>
    transaction(res, (owner) => {
      const { token } = valid(
        z.object({ token: z.string().length(24) }).strict(),
        req.body,
      );
      const row = db
        .prepare(
          "SELECT payload FROM previews WHERE owner=? AND token=? AND expires>?",
        )
        .get(owner, token, Date.now());
      check(row, "Preview expired or already used. Preview again.");
      const input = valid(preview, JSON.parse(String(row.payload)));
      const { prior, profile, conflicts } = project(owner, input);
      check(!conflicts.length);
      return record(owner, prior, profile, input.target);
    }),
  );
}

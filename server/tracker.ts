import type { DatabaseSync } from "node:sqlite";
import type { Express } from "express";
import { profileSchema } from "../src/domain.js";
import {
  todayParts,
  trackingAction,
  advance,
  emptyBook,
  type Book,
} from "../src/tracker.js";
export function tracker(app: Express, db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS tracking (
 owner TEXT NOT NULL, year INTEGER NOT NULL, sample INTEGER NOT NULL,
 revision INTEGER NOT NULL, request TEXT NOT NULL, payload TEXT NOT NULL, snapshot TEXT NOT NULL,
 PRIMARY KEY(owner,year,sample,revision), UNIQUE(owner,request))`);
  const read = db.prepare(
    "SELECT snapshot FROM tracking WHERE owner=? AND year=? AND sample=? ORDER BY revision DESC LIMIT 1",
  );
  function household(owner: string) {
    const row = db
      .prepare("SELECT profile,revision FROM households WHERE id=?")
      .get(owner)!;
    return {
      profile: profileSchema.parse(JSON.parse(String(row.profile))),
      revision: Number(row.revision),
    };
  }
  function get(
    owner: string,
    year: number,
    p: ReturnType<typeof household>["profile"],
  ): Book {
    const row = read.get(owner, year, Number(p.example));
    if (!row) return emptyBook(p.reserve);
    const snapshot: Book = JSON.parse(String(row.snapshot));
    if (!snapshot.entries.length) snapshot.opening = p.reserve;
    return snapshot;
  }
  app.get("/api/tracker", (req, res) => {
    const year = Number(req.query.year);
    if (
      typeof req.query.year !== "string" ||
      !/^\d{4}$/.test(req.query.year) ||
      year < 2000 ||
      year > todayParts().year
    )
      return res.status(400).json({ error: "Invalid tracking year." });
    const { profile, revision } = household(res.locals.id);
    res.json({
      book: get(res.locals.id, year, profile),
      householdRevision: revision,
    });
  });
  app.post("/api/tracker", (req, res) => {
    const parsed = trackingAction.safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json({ error: "Check the month, payment and savings amounts." });
    const data = parsed.data,
      owner = res.locals.id,
      payload = JSON.stringify(data);
    db.exec("BEGIN IMMEDIATE");
    try {
      const { profile, revision } = household(owner);
      const book = get(owner, data.year, profile);
      const prior = db
        .prepare("SELECT payload FROM tracking WHERE owner=? AND request=?")
        .get(owner, data.requestId);
      if (
        revision !== data.householdRevision ||
        (prior ? prior.payload !== payload : data.revision !== book.revision)
      ) {
        db.exec("ROLLBACK");
        return res.status(409).json({
          error: "Your household or tracker changed. Reload before continuing.",
        });
      }
      let next = book;
      if (!prior) {
        try {
          next = advance(book, data, profile);
        } catch (e) {
          db.exec("ROLLBACK");
          return res.status(422).json({ error: (e as Error).message });
        }
        db.prepare("INSERT INTO tracking VALUES(?,?,?,?,?,?,?)").run(
          owner,
          data.year,
          Number(profile.example),
          next.revision,
          data.requestId,
          payload,
          JSON.stringify(next),
        );
      }
      db.exec("COMMIT");
      res.json({ book: next, householdRevision: revision });
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  });
}

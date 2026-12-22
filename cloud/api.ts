import { profileSchema } from "../src/domain";
import {
  advance,
  emptyBook,
  todayParts,
  trackingAction,
  type Book,
} from "../src/tracker";
import { z } from "zod";

type Row = { revision: number; profile: string; books: string };
type Statement = {
  bind(...args: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all(): Promise<{ results: unknown[] }>;
  run(): Promise<{ meta: { changes: number } }>;
};
type DB = { prepare(sql: string): Statement };
const response = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const conflict = () =>
  response({ error: "Your plan changed. Reload to continue." }, 409);
const finish = z
  .object({
    after: z.number().int().min(1).max(5),
    days: z.boolean(),
    months: z.boolean(),
    action: z.boolean(),
  })
  .strict();
export async function api(request: Request, db: DB) {
  const owner = request.headers.get("oai-authenticated-user-id");
  const url = new URL(request.url);
  const path = url.pathname;
  const get = request.method === "GET";
  if (get && path === "/api/session") return response({ signedIn: !!owner });
  if (!owner)
    return response({ error: "Sign in to open a private plan." }, 401);
  if (
    !get &&
    (request.headers.get("X-Saath-Request") !== "1" ||
      request.headers.get("Origin") !== url.origin)
  )
    return response({ error: "Invalid request." }, 403);
  try {
    const raw = get ? "" : await request.text();
    if (raw.length > 16000)
      return response({ error: "Request too large." }, 413);
    const input = get ? null : JSON.parse(raw);
    if (path === "/api/participants") {
      if (get)
        return response(
          (
            await db
              .prepare(
                "SELECT code,arm,stage,rating,result FROM participants WHERE owner=? ORDER BY rowid DESC",
              )
              .bind(owner)
              .all()
          ).results,
        );
      const code = z.string().uuid().parse(input.code);
      if (input.stage === "read") {
        const rating = z.number().int().min(1).max(5).parse(input.rating);
        await db
          .prepare(
            "INSERT OR IGNORE INTO participants(owner,code,arm,stage,rating) VALUES(?,?,?,'read',?)",
          )
          .bind(
            owner,
            code,
            crypto.getRandomValues(new Uint8Array(1))[0] < 128
              ? "summary"
              : "interactive",
            rating,
          )
          .run();
      } else if (input.stage === "quiz") {
        await db
          .prepare(
            "UPDATE participants SET stage='quiz' WHERE owner=? AND code=? AND stage='read'",
          )
          .bind(owner, code)
          .run();
      } else if (input.stage === "done") {
        await db
          .prepare(
            "UPDATE participants SET stage='done',result=? WHERE owner=? AND code=? AND stage='quiz'",
          )
          .bind(JSON.stringify(finish.parse(input.result)), owner, code)
          .run();
      } else if (input.stage === "withdraw") {
        await db
          .prepare(
            "DELETE FROM participants WHERE owner=? AND code=? AND stage!='done'",
          )
          .bind(owner, code)
          .run();
        return response({ ok: true });
      } else return response({ error: "Invalid step." }, 400);
      const row = await db
        .prepare(
          "SELECT code,arm,stage,rating,result FROM participants WHERE owner=? AND code=?",
        )
        .bind(owner, code)
        .first<{ stage: string }>();
      return row?.stage === input.stage ? response(row) : conflict();
    }
    const row = await db
      .prepare("SELECT profile,revision,books FROM plans WHERE owner=?")
      .bind(owner)
      .first<Row>();
    const revision = row?.revision ?? 0;
    if (path === "/api/household") {
      if (get)
        return response({
          profile: row ? JSON.parse(row.profile) : null,
          revision,
        });
      if (input.revision !== revision) return conflict();
      const profile = profileSchema.parse(input.profile);
      if (profile.example)
        return response({ error: "Choose your own household." }, 400);
      const write = row
        ? db
            .prepare(
              "UPDATE plans SET profile=?,revision=revision+1 WHERE owner=? AND revision=?",
            )
            .bind(JSON.stringify(profile), owner, revision)
        : db
            .prepare("INSERT OR IGNORE INTO plans VALUES(?,?,1,'{}')")
            .bind(owner, JSON.stringify(profile));
      if (!(await write.run()).meta.changes) return conflict();
      return response({ profile, revision: revision + 1 });
    }
    if (path === "/api/tracker" && row) {
      const action = get ? null : trackingAction.parse(input);
      const year = action?.year ?? Number(url.searchParams.get("year"));
      if (!Number.isInteger(year) || year < 2000 || year > todayParts().year)
        return response({ error: "Invalid year." }, 400);
      const profile = profileSchema.parse(JSON.parse(row.profile));
      const books: Record<number, Book> = JSON.parse(row.books);
      let book = books[year] ?? emptyBook(profile.reserve);
      if (!book.entries.length) book.opening = profile.reserve;
      if (action) {
        if (
          revision !== action.householdRevision ||
          book.revision !== action.revision
        )
          return conflict();
        book = advance(book, action, profile);
        books[year] = book;
        if (
          !(
            await db
              .prepare(
                "UPDATE plans SET books=? WHERE owner=? AND revision=? AND books=?",
              )
              .bind(JSON.stringify(books), owner, revision, row.books)
              .run()
          ).meta.changes
        )
          return conflict();
      }
      return response({ book, householdRevision: revision });
    }
    return response({ error: "Plan unavailable." }, 404);
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return response({ error: "Check your entries." }, 400);
    return response(
      { error: "Unable to complete this request. Reload and retry." },
      500,
    );
  }
}

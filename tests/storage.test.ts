import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import express from "express";
import { once } from "node:events";
import { history } from "../server/history";
import { exampleProfile } from "../src/domain";

test("expired previews fail closed, interrupted writes roll back and history paginates", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE households(id TEXT PRIMARY KEY,profile TEXT,revision INTEGER,updated TEXT)",
  );
  db.prepare("INSERT INTO households VALUES('a',?,7,'')").run(
    JSON.stringify(exampleProfile),
  );
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.locals.id = "a";
    next();
  });
  history(app, db);
  app.use(
    (
      _: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      res.sendStatus(500);
    },
  );
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const request = (path: string, body?: unknown) =>
      fetch("http://127.0.0.1:" + address.port + "/api/" + path, {
        method: !body ? "GET" : path === "household" ? "PUT" : "POST",
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
      });
    const save = (revision: number) =>
      request("household", {
        profile: { ...exampleProfile, reserve: revision },
        revision,
      });
    db.exec(
      "CREATE TRIGGER fail BEFORE INSERT ON revisions BEGIN SELECT RAISE(ABORT,'test interruption'); END",
    );
    assert.equal((await save(7)).status, 500);
    assert.equal(
      db.prepare("SELECT revision FROM households").get()?.revision,
      7,
    );
    db.exec("DROP TRIGGER fail");
    for (let i = 7; i < 19; i++) assert.equal((await save(i)).status, 200);
    const page = await (await request("history")).json();
    assert.equal(page.items.length, 10);
    assert.equal(page.next, 10);
    const older = await (await request("history?before=" + page.next)).json();
    assert.deepEqual(
      older.items.map((r: { rev: number }) => r.rev),
      [9, 8],
    );
    const { token } = await (
      await request("history/preview", {
        target: 19,
        revision: 19,
        fields: ["reserve"],
      })
    ).json();
    assert.equal(token.length, 24);
    db.exec("UPDATE previews SET expires=0");
    assert.equal((await request("history/apply", { token })).status, 409);
    assert.equal(
      db.prepare("SELECT revision FROM households").get()?.revision,
      19,
    );
  } finally {
    server.close();
    db.close();
  }
});

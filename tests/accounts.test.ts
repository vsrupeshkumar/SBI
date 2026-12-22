import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { api } from "../cloud/api";
import { exampleProfile } from "../src/domain";
import { todayParts } from "../src/tracker";

function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("drizzle/0000_plans.sql", "utf8"));
  const adapter = {
    prepare(sql: string) {
      const query = db.prepare(sql);
      return {
        bind(...args: string[]) {
          return {
            first: async () => query.get(...args),
            all: async () => ({ results: query.all(...args) }),
            run: async () => ({ meta: query.run(...args) }),
          };
        },
      };
    },
  };
  return async (owner: string, path: string, value?: object) => {
    const headers = new Headers({
      "X-Saath-Request": "1",
      Origin: "https://saath.test",
    });
    if (owner) headers.set("oai-authenticated-user-id", owner);
    return api(
      new Request("https://saath.test/api/" + path, {
        method: value ? "POST" : "GET",
        headers,
        body: JSON.stringify(value),
      }),
      adapter as unknown as Parameters<typeof api>[1],
    );
  };
}
test("anonymous access is denied, new accounts start empty, and household and ledger writes are owner-scoped", async () => {
  const call = setup();
  for (const path of ["household", "tracker", "participants"]) {
    assert.equal((await call("", path)).status, 401);
    assert.equal((await call("", path, {})).status, 401);
  }
  const save = {
    profile: { ...exampleProfile, example: false, name: "A" },
    revision: 0,
  };
  assert.equal((await call("A", "household", save)).status, 200);
  assert.equal((await call("A", "household", save)).status, 409);
  assert.equal((await (await call("B", "household")).json()).profile, null);
  assert.equal(
    (
      await call("B", "household", {
        ...save,
        profile: { ...save.profile, name: "B" },
      })
    ).status,
    200,
  );
  const year = todayParts().year;
  const action = {
    year,
    householdRevision: 1,
    revision: 0,
    requestId: crypto.randomUUID(),
    change: { kind: "record", month: 0, opening: 0, saved: 800, paid: 500 },
  };
  assert.equal((await call("A", "tracker", action)).status, 200);
  assert.equal((await call("A", "tracker", action)).status, 409);
  for (const owner of ["A", "B"]) {
    assert.equal(
      (await (await call(owner, "household")).json()).profile.name,
      owner,
    );
    assert.equal(
      (await (await call(owner, "tracker?year=" + year)).json()).book.entries
        .length,
      owner === "A" ? 1 : 0,
    );
  }
});
test("participant assignment survives retries and progress is private to the facilitator", async () => {
  const call = setup();
  const code = crypto.randomUUID();
  const start = { code, stage: "read", rating: 3 };
  const row = await (await call("A", "participants", start)).json();
  assert.ok(["summary", "interactive"].includes(row.arm));
  assert.deepEqual(await (await call("A", "participants", start)).json(), row);
  const quiz = { code, stage: "quiz" };
  assert.equal((await call("B", "participants", quiz)).status, 409);
  assert.equal((await call("A", "participants", quiz)).status, 200);
  const done = {
    code,
    stage: "done",
    result: { days: true, months: true, action: false, after: 4 },
  };
  for (let i = 0; i < 2; i++)
    assert.equal((await call("A", "participants", done)).status, 200);
  const rows = await (await call("A", "participants")).json();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].arm, row.arm);
  assert.equal(rows[0].stage, "done");
  assert.deepEqual(await (await call("B", "participants")).json(), []);
});

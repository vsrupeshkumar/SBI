// Isolated synthetic benchmark. Never contacts a deployed service.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { householdRead, participantPage, interestRead } from "../cloud/queries";
import { exampleProfile } from "../src/domain";

const folder = mkdtempSync(join(tmpdir(), "saath-scale-"));
const db = new DatabaseSync(join(folder, "synthetic.db"));
try {
  for (const file of ["0000_plans", "0001_scale"])
    db.exec(readFileSync("drizzle/" + file + ".sql", "utf8"));
  const n = 1_000_000;
  const seed =
    "WITH RECURSIVE ids(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM ids WHERE i<?) ";
  db.exec("BEGIN");
  db.prepare(seed + "INSERT INTO plans SELECT 'u'||i,?,1,'{}' FROM ids").run(
    n,
    JSON.stringify({ ...exampleProfile, example: false }),
  );
  db.prepare(
    seed +
      "INSERT INTO participants SELECT 'f'||(i%1000), printf('%032x',i), 'interactive','read',3,NULL FROM ids",
  ).run(n);
  db.prepare(
    seed +
      "INSERT INTO plus_interest(owner,feature,price) SELECT 'u'||i,'review',99 FROM ids",
  ).run(n);
  db.exec("COMMIT");
  for (const table of ["plans", "participants", "plus_interest"])
    assert.equal(db.prepare("SELECT count(*) n FROM " + table).get()?.n, n);
  function sample(
    label: string,
    sql: string,
    params: (i: number) => (string | number)[],
    rows: number,
  ) {
    const stmt = db.prepare(sql);
    const queryPlan = db
      .prepare("EXPLAIN QUERY PLAN " + sql)
      .all(...params(1))
      .map((r) => r.detail)
      .join(" ");
    assert.match(queryPlan, /SEARCH/);
    assert.doesNotMatch(queryPlan, /SCAN |TEMP B-TREE/);
    const times = [];
    for (let i = 0; i < 2100; i++) {
      const args = params(i);
      const start = performance.now();
      const result = stmt.all(...args);
      const ms = performance.now() - start;
      assert.equal(result.length, rows);
      if (i >= 100) times.push(ms);
    }
    times.sort((a, b) => a - b);
    return {
      label,
      queryPlan,
      reads: times.length,
      p50ms: times[999],
      p95ms: times[1899],
      p99ms: times[1979],
    };
  }
  const account = (i: number) => ["u" + (1 + ((i * 7919) % n))];
  console.log(
    JSON.stringify(
      {
        environment:
          "Local SQLite, one sequential reader, 100 warmups per query, no network",
        rowsPerTable: n,
        node: process.version,
        queries: [
          sample("Household", householdRead, account, 1),
          sample(
            "Participant page plus lookahead",
            participantPage,
            (i) => ["f" + (i % 1000), 500000],
            26,
          ),
          sample("Survey", interestRead, account, 1),
        ],
      },
      null,
      2,
    ),
  );
} finally {
  db.close();
  rmSync(folder, { recursive: true, force: true });
}

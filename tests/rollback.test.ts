import { test } from "node:test";
import assert from "node:assert/strict";
import { rehearse } from "../scripts/rollback";
import { Admission, Pool } from "../server/work";
import { changes, undo } from "../src/history";
import { exampleProfile } from "../src/domain";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
const initial =
  "function cost(){const price=10;const fee=1;return price+fee;}\nfunction label(){return 'INR'}";
const price = initial.replace("10", "20");
const independent = price.replace("fee=1", "fee=5");
const versions = (...sources: string[]) =>
  sources.map((source, i) => ({
    source,
    commit: String(i),
    author: "agent" + i,
  }));
test("AST rollback preserves independent edits to the same function and refuses overlaps", () => {
  const v = versions(initial, price, independent);
  assert.equal(
    rehearse("x.ts", v, "cost", 1).candidate,
    initial.replace("fee=1", "fee=5"),
  );
  assert.equal(rehearse("x.ts", v, "cost").candidate, null);
  assert.equal(
    rehearse(
      "x.ts",
      versions(initial, price, price.replace("INR", "GBP")),
      "cost",
    ).candidate,
    initial.replace("INR", "GBP"),
  );
  for (const later of [
    price.replace("20", "30"),
    price.replace("fee=1", "fee=price"),
    price + "\nfunction downstream(){return cost()}",
  ]) {
    const result = rehearse("x.ts", versions(initial, price, later), "cost", 1);
    assert.equal(result.candidate, null);
    assert.equal(result.conflicts[0].author, "agent2");
  }
  assert.throws(() => rehearse("x.ts", v, "cost", 2), /did not change/);
  assert.throws(() => rehearse("x.ts", v, "cost", 99), /one-based/);
});
test("Git rehearsal uses committed sources, preserves dirty work and refuses output overwrite", () => {
  const cwd = mkdtempSync(join(tmpdir(), "saath-agent-"));
  try {
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
    git("init", "-q");
    for (const [i, source] of [initial, price, independent].entries()) {
      writeFileSync(join(cwd, "plan.ts"), source);
      git("add", "plan.ts");
      git(
        "-c",
        "user.name=Agent" + i,
        "-c",
        "user.email=test@example.org",
        "commit",
        "-qm",
        "turn " + i,
      );
    }
    writeFileSync(join(cwd, "plan.ts"), "unsaved");
    const run = () =>
      execFileSync(
        process.execPath,
        [
          resolve("node_modules/tsx/dist/cli.mjs"),
          resolve("scripts/rollback.ts"),
          "--commit",
          git("rev-parse", "HEAD~1"),
          "--file",
          "plan.ts",
          "--function",
          "cost",
          "--statement",
          "1",
          "--out",
          "candidate.ts",
        ],
        { cwd, encoding: "utf8", stdio: "pipe" },
      );
    assert.equal(JSON.parse(run()).author, "Agent1");
    assert.equal(
      readFileSync(join(cwd, "candidate.ts"), "utf8"),
      initial.replace("fee=1", "fee=5"),
    );
    assert.equal(readFileSync(join(cwd, "plan.ts"), "utf8"), "unsaved");
    assert.throws(run, /EEXIST/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
test("field rollback detects ABA edits, keeps unrelated months and isolates source data", () => {
  const a = structuredClone(exampleProfile),
    b = structuredClone(a);
  b.income[0]++;
  b.checklist[3] = true;
  const delta = changes(a, b);
  b.income[1]++;
  const r = undo(b, delta, new Set(["income.0"]));
  assert.deepEqual(r.conflicts, ["income.0"]);
  assert.equal(r.profile.income[1], b.income[1]);
  assert.equal(r.profile.checklist[3], false);
  assert.equal(b.checklist[3], true);
});
test("rolling and burst limits reset independently, FIFO deduplicates jobs and releases failures", async () => {
  const gate = new Admission();
  for (let i = 0; i < 20; i++) assert.equal(gate.take("a", 0), 0);
  assert.equal(gate.take("a", 0), 1);
  assert.equal(gate.take("b", 0), 0);
  for (let i = 1; i <= 20; i++) assert.equal(gate.take("a", 1000 * i), 0);
  assert.equal(gate.take("a", 21000), 39);
  assert.equal(gate.take("a", 60000), 0);
  const q = new Pool<number>(1, 1),
    trace: number[] = [];
  const a = q.submit("one", async () => {
    trace.push(1);
    throw Error("failure");
  });
  assert.equal(
    q.submit("one", async () => 0),
    a,
  );
  const b = q.submit("two", async () => {
    trace.push(2);
    return 2;
  });
  await assert.rejects(
    q.submit("three", async () => 3),
    /busy/,
  );
  await assert.rejects(a, /failure/);
  assert.equal(await b, 2);
  assert.deepEqual(trace, [1, 2]);
  assert.equal(await q.submit("one", async () => 4), 4);
});
test("dependency traversal finds indirect consumers, helper changes and missing bindings", () => {
  const wrap = "\nfunction total(){return cost()}";
  const indirect = rehearse(
    "x.ts",
    versions(
      initial + wrap,
      price + wrap,
      price + wrap + "\nfunction invoice(){return total()}",
    ),
    "cost",
    1,
  );
  assert.equal(indirect.candidate, null);
  assert.ok(indirect.conflicts.some((c) => c.unit === "invoice"));
  const helper = "\nfunction amount(){return 2}";
  const old = initial.replace("10", "amount()") + helper;
  assert.equal(
    rehearse(
      "x.ts",
      versions(old, price + helper, price + helper.replace("2", "3")),
      "cost",
      1,
    ).candidate,
    null,
  );
  const missing = rehearse(
    "x.ts",
    versions(
      "function cost(){const base=10;return base}",
      "function cost(){return 20}",
    ),
    "cost",
    1,
  );
  assert.match(missing.conflicts[0].reason, /new local diagnostic/);
});

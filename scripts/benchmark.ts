import assert from "node:assert/strict";
import { exampleProfile as p, analyse } from "../src/domain.ts";
import { paydayCheck } from "../src/payday.ts";

// Deliberately separate calendar arithmetic and event replay for cross-checking.
const year = 2027;
const base = analyse(p);
const fixed = base.rows.map((r) => r.planned);
let left = base.contributed;
const early = p.income.map((value) => {
  const amount = Math.min(
    left,
    Math.floor(Math.max(0, value - p.expenses) * 0.2),
  );
  left -= amount;
  return amount;
});
const movement = (amounts: number[]) =>
  amounts.reduce((v, n, i) => v + Math.max(0, n - fixed[i]), 0);
const earliestMove = movement(early);
const date = (i: number, d: number) =>
  Date.UTC(
    year,
    i,
    Math.min(d, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][i]),
  );
console.log(
  "delay_days,settings,original_funded,repaired_without_extra,still_need_cash,average_retimed_inr_for_repaired,greedy_retimed_inr_for_repaired",
);
let passed = 0,
  repaired = 0,
  short = 0,
  moved = 0;
function line(
  d: number | string,
  ok: number,
  changed: number,
  needs: number,
  sum: number,
) {
  console.log(
    [
      d,
      ok + changed + needs,
      ok,
      changed,
      needs,
      changed ? (sum / changed).toFixed(2) : "",
      changed ? earliestMove : "",
    ].join(","),
  );
}
for (let delay = 0; delay <= 60; delay++) {
  let ok = 0,
    changed = 0,
    needs = 0,
    sum = 0;
  for (let payday = 1; payday <= 31; payday++)
    for (let dueDay = 1; dueDay <= 31; dueDay++) {
      const result = paydayCheck(p, { year, payday, dueDay, delay });
      const revised = result.rows.map((row) => row.revised);
      const arrivals = fixed.map((_, i) => date(i, payday) + delay * 86400000);
      const deadlines = fixed.map((_, i) => date(i, dueDay));
      const need = (amounts: number[]) =>
        Math.max(
          0,
          ...deadlines.map((due, i) => {
            const cleared = amounts.reduce(
              (s, amount, k) => s + (arrivals[k] < due ? amount : 0),
              0,
            );
            return (i + 1) * p.premium - p.reserve - cleared;
          }),
        );
      assert.equal(result.unchangedExtra, need(fixed));
      assert.equal(result.extra, need(early));
      assert.equal(result.extra, need(revised));
      assert.equal(movement(revised), result.moved);
      assert.equal(result.moved, result.unchangedExtra - result.extra);
      assert.equal(
        revised.reduce((a, b) => a + b, 0),
        base.contributed,
      );
      assert.ok(
        result.rows.every(
          (r, i) =>
            r.revised >= 0 &&
            r.revised <=
              Math.floor(Math.max(0, p.income[i] - p.expenses) * 0.2),
        ),
      );
      if (result.extra > 0) needs++;
      else if (result.unchangedExtra === 0) ok++;
      else {
        changed++;
        sum += result.moved;
      }
    }
  line(delay, ok, changed, needs, sum);
  passed += ok;
  repaired += changed;
  short += needs;
  moved += sum;
}
line("total", passed, repaired, short, moved);

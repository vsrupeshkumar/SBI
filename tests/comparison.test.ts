import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, exampleProfile as sample } from "../src/domain";
import { experiment, shocks } from "../src/comparison";

test("all 780 unique shocks agree with the planner and replay exactly", () => {
  const run = experiment(sample).compare(50);
  assert.equal(new Set(shocks.map((s) => JSON.stringify(s))).size, 780);
  for (const r of run.results) {
    const reference = analyse(sample, r.drop, false, r);
    assert.equal(r.a.gap, reference.totalShortfall);
    const trace = run.inspect(r);
    assert.equal(trace.b.gap, r.b.gap);
    assert.equal(trace.b.first, r.b.first);
    assert.equal(
      trace.b.rows.reduce((s, t) => s + t.miss, 0),
      r.b.gap,
    );
    assert.equal(
      sample.reserve +
        trace.b.rows.reduce((s, t) => s + t.deposit, 0) +
        r.b.gap,
      12 * sample.premium + trace.b.rows[11].balance,
    );
  }
  assert.ok(run.gain.delta > 0 && run.risk.delta < 0);
});
test("all variants move only affordable deposits earlier and preserve the annual budget", () => {
  for (const profile of [
    sample,
    { ...sample, premium: 0 },
    { ...sample, income: Array(12).fill(0) },
    { ...sample, reserve: 0, income: [...Array(11).fill(0), 100000000] },
  ]) {
    const lab = experiment(profile);
    assert.equal(lab.compare(0).ties, 780);
    assert.throws(() => lab.compare(23));
    for (let shift = 0; shift <= 100; shift += 5) {
      const run = lab.compare(shift);
      let moved = 0;
      for (const [i, target] of run.b.targets.entries()) {
        assert.ok(
          target >= 0 &&
            target <= Math.max(0, profile.income[i] - profile.expenses) / 5,
        );
        moved += target - run.a.targets[i];
        assert.ok(moved >= 0);
      }
      assert.equal(moved, 0);
      assert.equal(run.wins + run.losses + run.ties, 780);
      assert.ok(lab.best.passes >= run.b.passes);
    }
  }
});

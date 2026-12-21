import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, limitFor } from "../src/answers";
import { analyse, exampleProfile as profile } from "../src/domain";
import { shocks } from "../src/comparison";

test("whole-percent breakpoints match exhaustive search in every income window", () => {
  for (const period of shocks.filter((s) => s.drop === 10)) {
    let best = -1;
    for (let i = 0; i <= 100; i++) {
      if (!analyse(profile, i, false, period).totalShortfall) best = i;
    }
    assert.equal(limitFor(profile, period), best);
  }
});
test("every proposed repair conserves cash and meets the minimum external funding bound at each deadline", () => {
  for (const s of shocks) {
    const result = answer(profile, s, s.drop);
    const base = analyse(profile, s.drop, false, s);
    let total = profile.reserve,
      needed = 0,
      external = 0,
      balance = profile.reserve;
    for (const [i, r] of result.rows.entries()) {
      const capacity = Math.floor(
        Math.max(0, base.rows[i].income - profile.expenses) / 5,
      );
      total += capacity - profile.premium;
      needed = Math.max(needed, -total);
      external += r.external;
      assert.equal(external, needed);
      assert.ok(r.extra >= 0 && r.extra + r.deposit <= capacity);
      balance += r.deposit + r.extra + r.external - profile.premium;
      assert.equal(r.balance, balance);
      assert.ok(balance >= 0);
    }
    assert.equal(result.extra + result.external, base.totalShortfall);
  }
});
test("limits distinguish an existing shortfall from full protection and reject malformed inputs", () => {
  const period = { start: 0, end: 11 };
  assert.equal(
    limitFor({ ...profile, reserve: 0, income: Array(12).fill(0) }, period),
    -1,
  );
  assert.equal(
    limitFor({ ...profile, reserve: 12 * profile.premium }, period),
    100,
  );
  assert.throws(() => answer(profile, period, 10.5));
  assert.throws(() => answer(profile, { start: 2, end: 0 }, 10));
});

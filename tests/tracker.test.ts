import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  advance,
  emptyBook,
  project,
  smooth,
  trackingCsv,
  type Action,
  type Book,
} from "../src/tracker";
import { exampleProfile as profile } from "../src/domain";

test("lowest monthly ceiling and minimum deposits match a brute-force search over every three-month capacity pattern", () => {
  const values = [0, 1, 2, 3];
  for (const a of values)
    for (const b of values)
      for (const c of values)
        for (const due of values)
          for (const initial of values) {
            const caps = [a, b, c];
            const { payments, deposits, limit } = smooth(caps, due, initial);
            let best = -1,
              bestLimit = Infinity,
              bestTotal = Infinity;
            for (let x = 0; x <= a; x++)
              for (let y = 0; y <= b; y++)
                for (let z = 0; z <= c; z++) {
                  let cash = initial,
                    score = 0;
                  for (const deposit of [x, y, z]) {
                    cash += deposit;
                    const paid = Math.min(cash, due);
                    cash -= paid;
                    score = score * 4 + paid;
                  }
                  const ceiling = Math.max(x, y, z);
                  if (score > best || (score === best && ceiling < bestLimit)) {
                    best = score;
                    bestLimit = ceiling;
                    bestTotal = x + y + z;
                  } else if (score === best && ceiling === bestLimit)
                    bestTotal = Math.min(bestTotal, x + y + z);
                }
            let cash = initial;
            assert.equal(
              payments.reduce((s, p) => s * 4 + p, 0),
              best,
            );
            assert.equal(limit, bestLimit);
            assert.equal(
              deposits.reduce((s, d) => s + d, 0),
              bestTotal,
            );
            deposits.forEach((d, i) => {
              assert.ok(d >= 0 && d <= Math.min(limit, caps[i]));
              cash += d - payments[i];
              assert.ok(cash >= 0);
            });
          }
});
const step = (book: Book, change: Action["change"], premium = 1200) =>
  advance(
    book,
    {
      revision: book.revision,
      householdRevision: 0,
      requestId: randomUUID(),
      year: 2026,
      change,
    },
    { ...profile, premium },
    "2026-09-12",
  );
test("corrections replay later payments, freeze historical premiums and keep unpaid amounts separate", () => {
  const jan = step(emptyBook(0), {
    kind: "record",
    month: 0,
    saved: 1000,
    paid: 800,
    opening: 300,
  });
  const feb = step(
    jan,
    { kind: "record", month: 1, saved: 400, paid: 900 },
    900,
  );
  assert.throws(
    () => step(feb, { kind: "record", month: 0, saved: 999, paid: 800 }),
    /Feb/,
  );
  const revised = step(
    feb,
    { kind: "record", month: 0, saved: 1100, paid: 800 },
    3000,
  );
  const result = project(revised, { ...profile, premium: 1500 }, 0, 100);
  assert.equal(result.reserve, 100);
  assert.equal(result.unpaid, 400);
  assert.deepEqual(
    result.rows.slice(0, 3).map((r) => r.due),
    [1200, 900, 1500],
  );
  assert.equal(result.shortfall, 14900);
  assert.equal(result.first, 2);
  assert.equal(result.paid, 1700);
  assert.equal(feb.entries[0].saved, 1000);
  assert.throws(() => step(revised, { kind: "remove", month: 0 }));
  assert.equal(step(revised, { kind: "remove", month: 1 }).entries.length, 1);
  const csv = trackingCsv(result, 2026, 100);
  assert.match(csv, /Jan,recorded,1200,1100,800,600,400,/);
  assert.ok(!csv.includes(profile.name));
});
test("month boundaries, skipped months, overpayments, future dates and cash limits", () => {
  const fresh = emptyBook(0);
  const entry = {
    kind: "record" as const,
    month: 7,
    saved: 1200,
    paid: 1200,
    opening: 0,
  };
  const aug = step(fresh, entry);
  for (const patch of [
    { month: 9 },
    { saved: -1 },
    { paid: 1201 },
    { saved: 2.4 },
    { saved: 0 },
    { opening: undefined },
  ]) {
    assert.throws(() => step(fresh, { ...entry, ...patch }));
  }
  assert.throws(() => step(aug, { ...entry, month: 6, opening: undefined }));
  assert.throws(() => step(aug, { ...entry, month: 8 }));
  assert.equal(project(fresh, profile, 11).rows.length, 1);
  const closed = project(
    {
      revision: 1,
      opening: 0,
      entries: [{ month: 11, due: 1200, paid: 1200, saved: 1200 }],
    },
    profile,
    11,
  );
  assert.equal(closed.next, 12);
  assert.equal(closed.limit, 0);
  assert.equal(closed.shortfall, 0);
});

import { trackerReminders } from "../src/reminders";
test("remaining reminders skip recorded and past months on India dates and exclude amounts by default", () => {
  const book = step(emptyBook(0), {
    kind: "record",
    month: 0,
    opening: 0,
    paid: 0,
    saved: 0,
  });
  const plan = project(book, profile, 0);
  const jan = trackerReminders(
    plan,
    2026,
    20,
    false,
    new Date("2026-01-01T00:00:00Z"),
  );
  assert.equal(jan.count, 11);
  assert.doesNotMatch(jan.file, /INR|DATE:20260120|Sharma/);
  const feb = trackerReminders(
    plan,
    2026,
    20,
    true,
    new Date("2026-02-20T19:00:00Z"),
  );
  assert.equal(feb.count, 10);
  assert.match(feb.file, /DATE:20260320/);
  assert.match(feb.file, /INR/);
  assert.throws(() => trackerReminders(plan, 2026, 32, false));
});
test("changing the opening reserve is allowed only on the first month and must still fund all later payments", () => {
  const jan = step(emptyBook(0), {
    kind: "record",
    month: 0,
    opening: 1500,
    saved: 0,
    paid: 1200,
  });
  const feb = step(jan, { kind: "record", month: 1, saved: 900, paid: 1200 });
  assert.equal(
    step(feb, { kind: "record", month: 0, opening: 2000, saved: 0, paid: 1200 })
      .opening,
    2000,
  );
  assert.throws(
    () =>
      step(feb, {
        kind: "record",
        month: 0,
        opening: 1499,
        saved: 0,
        paid: 1200,
      }),
    /Feb/,
  );
  assert.throws(
    () =>
      step(feb, {
        kind: "record",
        month: 1,
        opening: 5000,
        saved: 900,
        paid: 1200,
      }),
    /first/,
  );
});

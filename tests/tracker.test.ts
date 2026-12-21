import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  advance,
  catchUp,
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

test("split settlements preserve historical cash, reconcile outstanding amounts and reverse cleanly", () => {
  const jan = step(emptyBook(0), {
    kind: "record",
    month: 0,
    opening: 100,
    saved: 800,
    paid: 800,
  });
  const feb = step(jan, {
    kind: "record",
    month: 1,
    saved: 1100,
    paid: 900,
    settlements: [{ month: 0, amount: 200 }],
  });
  const mar = step(feb, {
    kind: "record",
    month: 2,
    saved: 1700,
    paid: 1200,
    settlements: [
      { month: 0, amount: 200 },
      { month: 1, amount: 300 },
    ],
  });
  const result = project(mar, profile, 0);
  assert.equal(result.paid, 3600);
  assert.equal(result.unpaid, 0);
  assert.deepEqual(
    result.rows.slice(0, 3).map((r) => [r.balance, r.received, r.late, r.gap]),
    [
      [100, 400, 0, 0],
      [100, 300, 200, 0],
      [100, 0, 500, 0],
    ],
  );
  assert.match(
    trackingCsv(result, 2026, 0),
    /Mar,recorded,1200,1700,1200,100,0,,500,0,Jan 200 \| Feb 300,1700/,
  );
  assert.equal(
    project(step(mar, { kind: "remove", month: 2 }), profile, 0).unpaid,
    500,
  );
  const edit = { kind: "record" as const, month: 2, saved: 1700, paid: 1200 };
  assert.equal(project(step(mar, edit), profile, 0).unpaid, 0);
  const cleared = project(step(mar, { ...edit, settlements: [] }), profile, 0);
  assert.equal(cleared.unpaid, 500);
  assert.equal(cleared.reserve, 600);
  assert.throws(
    () => step(mar, { kind: "record", month: 0, saved: 1000, paid: 801 }),
    /Mar payment exceeds/,
  );
  assert.throws(
    () => step(mar, { ...edit, saved: 1599 }),
    /Mar payments exceed/,
  );
  assert.equal(project(mar, profile, 0).reserve, 100);
});
test("a late payment must identify one valid earlier bill per allocation", () => {
  const base = step(emptyBook(0), {
    kind: "record",
    month: 3,
    saved: 1000,
    paid: 1000,
    opening: 0,
  });
  const valid = { month: 3, amount: 100 };
  for (const settlements of [
    [valid, valid],
    [{ ...valid, month: 2 }],
    [{ ...valid, month: 4 }],
    [{ ...valid, month: 5 }],
    ...[0, -1, 201, 1.2].map((amount) => [{ ...valid, amount }]),
  ]) {
    assert.throws(() =>
      step(base, {
        kind: "record",
        month: 4,
        saved: 3000,
        paid: 1200,
        settlements,
      }),
    );
  }
});
test("settling now requires cash before future income and reprojects only the remaining months", () => {
  const book = step(emptyBook(0), {
    kind: "record",
    month: 0,
    opening: 300,
    saved: 800,
    paid: 800,
  });
  const plan = project(book, profile, 0, 100);
  assert.deepEqual(catchUp(plan, profile, 100), {
    extra: 100,
    remaining: 0,
    deposit: 0,
    shortfall: 13200,
  });
  assert.equal(plan.reserve, 300);
  assert.equal(plan.shortfall, 12900);
  const final = project(
    { ...book, opening: 600, entries: [{ ...book.entries[0], month: 11 }] },
    profile,
    11,
  );
  assert.deepEqual(catchUp(final, profile), {
    extra: 0,
    remaining: 200,
    deposit: 0,
    shortfall: 0,
  });
  const after = step(
    book,
    {
      kind: "record",
      month: 1,
      saved: 100,
      paid: 0,
      settlements: [{ month: 0, amount: 400 }],
    },
    0,
  );
  assert.equal(project(after, { ...profile, premium: 0 }, 0).unpaid, 0);
  assert.throws(() =>
    step(
      emptyBook(0),
      { kind: "record", month: 0, opening: 0, saved: 0, paid: 0 },
      0,
    ),
  );
});

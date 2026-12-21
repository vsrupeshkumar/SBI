import { paydayCheck, paydayCsv, repairDeadlines } from "../src/payday.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyse,
  exampleProfile,
  profileSchema,
  report,
} from "../src/domain.ts";

test("baseline produces a feasible plan with conserved money", () => {
  const a = analyse(exampleProfile);
  assert.equal(a.fundedMonths, 12);
  assert.equal(a.contributed, 14400);
  assert.equal(a.totalShortfall, 0);
  assert.equal(a.closingReserve, 2400);
  let balance = exampleProfile.reserve;
  for (const row of a.rows) {
    assert.ok(
      row.contribution <=
        Math.floor(Math.max(0, row.income - exampleProfile.expenses) * 0.2),
    );
    balance += row.contribution - exampleProfile.premium + row.shortfall;
    assert.equal(row.reserve, balance);
  }
});
test("zero income cannot invent contributions or premium coverage", () => {
  const a = analyse({
    ...exampleProfile,
    income: Array(12).fill(0),
    reserve: 0,
  });
  assert.equal(a.contributed, 0);
  assert.equal(a.totalShortfall, 14400);
  assert.equal(a.fundedMonths, 0);
  assert.equal(a.closingReserve, 0);
});
test("later surplus is shifted early enough to fund a lean month", () => {
  const p = {
    ...exampleProfile,
    income: [40000, 0, ...Array(10).fill(100000)],
    expenses: 0,
    premium: 1000,
    reserve: 0,
  };
  const a = analyse(p);
  assert.equal(a.rows[0].contribution, 2000);
  assert.equal(a.rows[1].shortfall, 0);
  assert.equal(a.fundedMonths, 12);
  assert.equal(a.contributed, 12000);
});
test("reserve funds only as many premiums as it can afford", () => {
  const a = analyse({
    ...exampleProfile,
    income: Array(12).fill(0),
    reserve: 2500,
  });
  assert.equal(a.fundedMonths, 2);
  assert.equal(a.rows[2].shortfall, 1100);
  assert.equal(a.totalShortfall, 11900);
});
test("higher income shocks never improve the same plan", () => {
  let previous = analyse(exampleProfile, 0);
  for (let shock = 5; shock <= 100; shock += 5) {
    const next = analyse(exampleProfile, shock);
    assert.ok(next.totalShortfall >= previous.totalShortfall);
    assert.ok(next.closingReserve <= previous.closingReserve);
    assert.ok(next.contributed <= previous.contributed);
    previous = next;
  }
});
test("cash-flow guardrails hold over deterministic varied households", () => {
  let seed = 341;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 300; i++) {
    const p = {
      ...exampleProfile,
      income: Array.from({ length: 12 }, () => Math.floor(rand() * 150000)),
      expenses: Math.floor(rand() * 50000),
      premium: Math.floor(rand() * 10000),
      reserve: Math.floor(rand() * 25000),
    };
    const a = analyse(p, Math.floor(rand() * 101));
    assert.ok(a.contributed <= p.premium * 12);
    assert.ok(a.closingReserve >= 0);
    assert.equal(
      p.reserve + a.contributed - (p.premium * 12 - a.totalShortfall),
      a.closingReserve,
    );
    a.rows.forEach((r) => {
      assert.ok(r.contribution >= 0);
      assert.ok(
        r.contribution <= Math.floor(Math.max(0, r.income - p.expenses) * 0.2),
      );
    });
  }
});
test("coverage gap never becomes negative and uses explicit assumptions", () => {
  const a = analyse(exampleProfile);
  assert.equal(a.needed, 4980000);
  assert.equal(a.gap, 0);
  assert.equal(analyse({ ...exampleProfile, cover: 0 }).gap, 4980000);
  assert.equal(analyse({ ...exampleProfile, savings: 100000000 }).needed, 0);
});
test("invalid domain inputs are rejected", () => {
  for (const patch of [
    { premium: -1 },
    { income: [3000] },
    { reserve: NaN },
    { supportYears: 0 },
    { expenses: 1.5 },
    { name: "" },
    { checklist: [true] },
  ])
    assert.equal(
      profileSchema.safeParse({ ...exampleProfile, ...patch }).success,
      false,
    );
  assert.throws(() => analyse(exampleProfile, NaN));
  assert.throws(() => analyse(exampleProfile, -1));
  assert.throws(() => analyse(exampleProfile, 101));
});
test("report includes scenario, model limits and actual checklist", () => {
  const text = report(exampleProfile, 40);
  assert.match(text, /June–August income reduction: 40%/);
  assert.match(text, /\[x\] Locate/);
  assert.match(text, /\[ \] Tell your nominee/);
  assert.match(text, /No inflation/);
});

test("an April contribution covers August without changing the household", () => {
  const original = structuredClone(exampleProfile);
  const fixed = analyse(exampleProfile, 40),
    alternative = analyse(exampleProfile, 40, true);
  assert.equal(fixed.totalShortfall, 1200);
  assert.equal(alternative.totalShortfall, 0);
  assert.equal(alternative.extra, 1200);
  assert.equal(alternative.rows[3].contribution, 3114);
  assert.equal(alternative.rows[7].shortfall, 0);
  assert.equal(alternative.closingReserve, 2400);
  assert.deepEqual(original, exampleProfile);
  assert.match(report(exampleProfile, 40, true), /Apr \+INR 1200/);
  assert.deepEqual(analyse(original, 0, true), analyse(original));
});

test("a pre-monsoon change uses spare capacity only, never funding past gaps with future earnings", () => {
  let seed = 91;
  const number = (max: number) => {
    seed = (48271 * seed) % 2147483647;
    return Math.floor((seed / 2147483647) * max);
  };
  for (let i = 0; i < 500; i++) {
    const p = {
      ...exampleProfile,
      income: Array.from({ length: 12 }, () => number(80000)),
      premium: number(5000),
      reserve: number(8000),
      expenses: number(42000),
    };
    const shock = number(101);
    const before = analyse(p, shock),
      after = analyse(p, shock, true);
    assert.equal(before.totalShortfall - after.totalShortfall, after.extra);
    assert.ok(after.contributed <= after.annualPremium);
    assert.equal(
      p.reserve + after.contributed + after.totalShortfall,
      after.closingReserve + after.annualPremium,
    );
    for (const [i, r] of after.rows.entries()) {
      assert.ok(
        r.contribution <= Math.floor(Math.max(0, r.income - p.expenses) * 0.2),
      );
      assert.equal(r.contribution, before.rows[i].contribution + r.extra);
      assert.ok(r.shortfall <= before.rows[i].shortfall);
      if (i >= 5) assert.equal(r.extra, 0);
    }
  }
});

test("private reminders only include scenario amounts with opt-in", async () => {
  const { reminderFile } = await import("../src/reminders.ts");
  const option = analyse(exampleProfile, 40, true);
  const text = reminderFile(option, 2028, 28, true);
  assert.match(
    text,
    /DTSTART;VALUE=DATE:20280428\r\nSUMMARY:Saath - Monthly plan review\r\nDESCRIPTION:Set aside INR 3114/,
  );
  assert.match(text, /DTSTART;VALUE=DATE:20280228/);
  assert.ok(text.split("\r\n").every((line) => line.length <= 75));
  assert.throws(() => reminderFile(option, 2025, 31, true));
});

test("year-round stress testing identifies the binding month and exact reserve", async () => {
  const { stressTest, stressTestCsv } = await import("../src/resilience.ts");
  const result = stressTest(exampleProfile, 40);
  assert.equal(result.scenarios.length, 10);
  assert.equal(result.fixedPasses, 0);
  assert.equal(result.adaptivePasses, 6);
  assert.equal(result.worst.window, "Mar–May");
  assert.equal(result.worst.bindingMonth, 6);
  assert.equal(result.worst.minimumReserve, 7000);
  assert.equal(result.topUp, 4600);
  const atBound = stressTest({ ...exampleProfile, reserve: 7000 }, 40);
  const belowBound = stressTest({ ...exampleProfile, reserve: 6999 }, 40);
  assert.equal(atBound.adaptivePasses, 10);
  assert.ok(belowBound.adaptivePasses < 10);
  for (const scenario of result.scenarios) {
    assert.ok(scenario.adaptive.shortfall <= scenario.fixed.shortfall);
    assert.ok(
      scenario.deposits.every((deposit, i) => deposit <= scenario.capacity[i]),
    );
    assert.equal(
      scenario.adaptive.shortfall,
      Math.max(0, scenario.minimumReserve - exampleProfile.reserve),
    );
  }
  const csv = stressTestCsv(result, 40, exampleProfile);
  assert.equal(csv.trim().split("\r\n").length, 121);
  assert.ok(!csv.includes(exampleProfile.name));
});

test("reserve schedule minimizes the monthly cap across all windows and preserves cash", async () => {
  const { buildSavingsSchedule, stressTest } =
    await import("../src/resilience.ts");
  for (const drop of [20, 40, 60, 80, 100]) {
    const result = stressTest(exampleProfile, drop);
    for (const scenario of result.scenarios) {
      const schedule = buildSavingsSchedule(
        exampleProfile,
        result,
        scenario.start,
      );
      let cash = schedule.openingReserve;
      for (const row of schedule.rows) {
        assert.ok(row.deposit >= 0);
        assert.ok(row.deposit <= Math.min(row.capacity, schedule.monthlyCap));
        cash += row.deposit - row.premium;
        assert.equal(row.closingReserve, cash);
        assert.ok(cash >= 0);
      }
      if (drop === 40) {
        assert.equal(schedule.monthlyCap, 1200);
        assert.equal(schedule.openingReserve, 7000);
      }
    }
    const { monthlyCap, openingReserve } = buildSavingsSchedule(
      exampleProfile,
      result,
      0,
    );
    assert.ok(
      result.scenarios.some(({ capacity }) => {
        let cash = openingReserve;
        return capacity.some((monthCapacity) => {
          cash +=
            Math.min(monthlyCap - 1, monthCapacity) - exampleProfile.premium;
          return cash < 0;
        });
      }),
    );
  }
  const funded = { ...exampleProfile, reserve: exampleProfile.premium * 12 };
  const fundedSchedule = buildSavingsSchedule(
    funded,
    stressTest(funded, 40),
    0,
  );
  assert.equal(fundedSchedule.monthlyCap, 0);
  assert.ok(fundedSchedule.rows.every((row) => row.deposit === 0));
});

test("a lower monthly limit raises the exact reserve needed, and zero means prepay all", async () => {
  const { reserveForMonthlyCap, buildSavingsSchedule, stressTest } =
    await import("../src/resilience.ts");
  const testResult = stressTest(exampleProfile, 40);
  const capped = reserveForMonthlyCap(testResult, exampleProfile.premium, 600);
  assert.equal(capped.minimumReserve, 10200);
  assert.equal(capped.bindingMonth, 11);
  assert.equal(
    reserveForMonthlyCap(testResult, exampleProfile.premium, 0).minimumReserve,
    14400,
  );
  for (const scenario of testResult.scenarios) {
    const plan = buildSavingsSchedule(
      exampleProfile,
      testResult,
      scenario.start,
      600,
    );
    assert.equal(plan.openingReserve, capped.minimumReserve);
    assert.ok(
      plan.rows.every((row) => row.deposit <= 600 && row.closingReserve >= 0),
    );
  }
  assert.throws(() =>
    reserveForMonthlyCap(testResult, exampleProfile.premium, -1),
  );
});

const dates = { year: 2027, payday: 5, dueDay: 10, delay: 7 };

test("payday check finds the first missed date and moves the fewest rupees", () => {
  const sample = structuredClone(exampleProfile);
  const result = paydayCheck(sample, dates);
  assert.equal(result.firstGap, 2);
  assert.equal(result.rows[2].date, "2027-03-10");
  assert.equal(result.rows[2].originalMargin, -595);
  assert.equal(result.rows[2].originalCleared, 605);
  assert.equal(result.rows[2].revisedMargin, 0);
  assert.equal(result.unchangedExtra, 1200);
  assert.equal(result.moved, 1200);
  assert.equal(result.extra, 0);
  assert.equal(result.beforeDays, 4);
  assert.equal(result.afterDays, 32);
  assert.deepEqual(
    result.rows.map((r) => r.revised - r.original),
    [397, 198, 0, 74, 531, 0, 0, 0, -612, -588, 0, 0],
  );
  assert.deepEqual(sample, exampleProfile);
  const csv = paydayCsv(result);
  assert.equal(csv.trim().split("\r\n").length, 13);
  assert.ok(
    csv.includes(
      "Mar,2027-03-05,2027-03-12,7,3200,1612,1612,2027-03-10,1200,2400,0,3600,605,1200,-595,0",
    ),
  );
  assert.ok(!csv.includes(sample.name) && !csv.includes(sample.city));
});

test("credits on the debit date are excluded, even across leap days and year boundaries", () => {
  const run = (delay: number, year = 2027) =>
    paydayCheck(exampleProfile, { ...dates, delay, year });
  assert.equal(run(4).firstGap, -1);
  assert.equal(run(4).moved, 0);
  assert.equal(run(5).firstGap, 2);
  assert.equal(run(32).extra, 0);
  assert.equal(run(33).extra, 400);
  assert.equal(run(33).bindingIndex, 2);
  assert.equal(run(33).rows[1].latest, "2027-03-10");
  assert.equal(run(33, 2028).extra, 0);
  const custom = paydayCheck(exampleProfile, {
    ...dates,
    year: 2028,
    overrides: { 1: 31, 11: 31 },
    dueDay: 31,
  });
  assert.equal(custom.rows[1].expected, "2028-02-29");
  assert.equal(custom.rows[1].date, "2028-02-29");
  assert.equal(custom.rows[11].latest, "2029-01-07");
  assert.equal(
    custom.rows[11].revisedCleared,
    custom.annual - custom.rows[11].revised,
  );
  for (const bad of [
    { delay: 61 },
    { year: 1999 },
    { payday: 0 },
    { dueDay: 32 },
    { overrides: { 2: 1.5 } },
    { overrides: { 12: 1 } },
  ]) {
    assert.throws(() => paydayCheck(exampleProfile, { ...dates, ...bad }));
  }
});

test("zero savings capacity and a fully funded opening reserve stay distinct", () => {
  const broke = paydayCheck(
    { ...exampleProfile, income: Array(12).fill(0), reserve: 0 },
    dates,
  );
  assert.equal(broke.moved, 0);
  assert.equal(broke.extra, 14400);
  assert.equal(broke.beforeDays, -1);
  assert.equal(broke.afterDays, null);
  assert.equal(broke.bindingIndex, 11);
  assert.equal(paydayCheck({ ...exampleProfile, premium: 0 }, dates).extra, 0);
  const prepaid = paydayCheck({ ...exampleProfile, reserve: 14400 }, dates);
  assert.equal(prepaid.firstGap, -1);
  assert.equal(prepaid.beforeDays, null);
  assert.equal(prepaid.moved, 0);
});

test("every small schedule agrees with exhaustive integer optimization", () => {
  // Independently enumerate all four-period schedules with capacities up to 2.
  const vectors = (limits: number[]): number[][] =>
    limits.length === 0
      ? [[]]
      : vectors(limits.slice(1)).flatMap((tail) =>
          Array.from({ length: limits[0] + 1 }, (_, i) => [i, ...tail]),
        );
  const sum = (a: number[]) => a.reduce((n, x) => n + x, 0);
  for (const caps of vectors([2, 2, 2, 2])) {
    const choices = vectors(caps);
    for (const plan of choices)
      for (const counts of [
        [0, 1, 2, 3],
        [1, 1, 2, 4],
        [0, 0, 1, 3],
        [1, 2, 3, 4],
        [0, 1, 1, 4],
      ])
        for (const reserve of [0, 1, 2]) {
          const deadlines = counts.map((count, i) => ({ count, due: i + 1 }));
          const result = repairDeadlines(plan, caps, reserve, deadlines);
          const score = (x: number[]) => [
            Math.max(
              0,
              ...deadlines.map(
                ({ count, due }) => due - reserve - sum(x.slice(0, count)),
              ),
            ),
            sum(x.map((v, i) => Math.max(0, v - plan[i]))),
            sum(
              x.map(
                (_, i) => sum(x.slice(0, i + 1)) - sum(plan.slice(0, i + 1)),
              ),
            ),
          ];
          const optimum = choices
            .filter((x) => sum(x) === sum(plan))
            .map(score)
            .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])[0];
          assert.deepEqual(score(result.revised), optimum);
          assert.equal(result.extra, optimum[0]);
          assert.equal(result.moved, optimum[1]);
          assert.equal(sum(result.revised), sum(plan));
          assert.ok(result.revised.every((v, i) => v >= 0 && v <= caps[i]));
        }
  }
});

test("delay limits and deadline balances replay independently on irregular calendars", () => {
  let seed = 981;
  const next = (bound: number) =>
    Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * bound);
  for (let i = 0; i < 450; i++) {
    const profile = {
      ...exampleProfile,
      reserve: next(20000),
      income: monthsForTest(() => next(75000)),
      premium: next(4200),
      expenses: next(40000),
    };
    const result = paydayCheck(profile, {
      year: 2027 + next(5),
      payday: next(31) + 1,
      dueDay: next(31) + 1,
      delay: next(61),
      overrides: Object.fromEntries(
        monthsForTest(() => next(31) + 1).entries(),
      ),
    });
    const { rows } = result;
    for (const revised of [false, true]) {
      const start = profile.reserve + (revised ? result.extra : 0);
      const limit = revised ? result.afterDays : result.beforeDays;
      const margins = (late: number) =>
        rows.map(
          (row, i) =>
            start +
            rows.reduce(
              (s, r) =>
                s +
                (Date.parse(r.expected) + late * 86400000 < Date.parse(row.date)
                  ? revised
                    ? r.revised
                    : r.original
                  : 0),
              0,
            ) -
            (i + 1) * profile.premium,
        );
      assert.deepEqual(
        margins(result.settings.delay),
        rows.map((r) => (revised ? r.revisedMargin : r.originalMargin)),
      );
      if (limit === null) assert.ok(start >= profile.premium * 12);
      else {
        if (limit >= 0) assert.ok(margins(limit).every((m) => m >= 0));
        assert.ok(margins(limit + 1).some((m) => m < 0));
      }
    }
    assert.ok(
      rows.every(
        (r) =>
          r.revisedMargin >= 0 && r.revised >= 0 && r.revised <= r.capacity,
      ),
    );
    assert.equal(
      rows.reduce((s, r) => s + r.revised, 0),
      result.annual,
    );
  }
  function monthsForTest(value: () => number) {
    return Array.from({ length: 12 }, value);
  }
});

test("workplace cover dates exclude both insured endpoints and never invent missing dates", async () => {
  const { coverBreak } = await import("../src/transition.ts");
  assert.deepEqual(coverBreak("2027-05-31", "2027-06-15"), {
    days: 14,
    from: "2027-06-01",
    through: "2027-06-14",
  });
  assert.equal(coverBreak("2027-05-31", "2027-06-01")?.days, 0);
  assert.equal(coverBreak("2027-05-31", "2027-05-20")?.days, 0);
  assert.equal(coverBreak("2028-02-28", "2028-03-01")?.days, 1);
  assert.equal(coverBreak("2027-12-30", "2028-01-02")?.days, 2);
  assert.equal(coverBreak("2027-02-29", "2027-03-09"), null);
  assert.equal(coverBreak("", "2027-03-09"), null);
});

test("the support ledger counts only full months, drops completed bills and separates employers", async () => {
  const { firstJobExample, compareJobs, ownValues, familyRunway } =
    await import("../src/transition.ts");
  const result = compareJobs(firstJobExample)!;
  assert.equal(result.before.resources, 240000);
  assert.equal(result.after.resources, 340000);
  assert.equal(result.between.needed, 204000);
  assert.equal(result.between.shortfall, 164000);
  assert.equal(result.between.ledger[11].due, 10000);
  assert.equal(result.between.ledger[12].due, 7000);
  assert.equal(result.between.funded, 4);
  assert.equal(result.before.funded, 24);
  assert.equal(
    compareJobs({ ...firstJobExample, savings: "39999" })!.between.funded,
    3,
  );
  assert.equal(
    compareJobs({ ...firstJobExample, personal: "164000" })!.between.funded,
    24,
  );
  assert.equal(compareJobs(ownValues)!.between.horizon, 0);
  for (const bad of ["1.2", "-2", "₹5", "", "2e8", "9999999999"])
    assert.equal(compareJobs({ ...firstJobExample, current: bad }), null);
  assert.throws(() => familyRunway([{ monthly: 4, months: -3 }], 1, 2, 3));
});

test("next debit protects essentials and counts only new income before the debit", async () => {
  const { checkNextDebit } = await import("../src/transition.ts");
  const v = {
    today: "2027-06-01",
    due: "2027-06-07",
    pay: "2027-06-06",
    cash: "3000",
    essentials: "2400",
    premium: "1200",
    surplus: "600",
  };
  assert.equal(checkNextDebit(v)?.status, "pending");
  assert.equal(checkNextDebit({ ...v, pay: v.due })?.gap, 600);
  assert.equal(checkNextDebit({ ...v, essentials: "1800" })?.status, "ready");
  assert.equal(
    checkNextDebit({ ...v, essentials: "3400", surplus: "2000" })?.remaining,
    1600,
  );
  assert.equal(checkNextDebit({ ...v, due: v.today })?.status, "verify");
  assert.equal(checkNextDebit({ ...v, pay: v.today }), null);
  assert.equal(checkNextDebit({ ...v, premium: "0" }), null);
});

test("a delayed claim can clear arrears but cannot undo a missed bill", async () => {
  const { compareJobs, firstJobExample, familyRunway } =
    await import("../src/transition.ts");
  const { before, between } = compareJobs({ ...firstJobExample, workWait: 6 })!;
  assert.equal(before.funded, 4);
  assert.equal(before.immediateFunded, 24);
  assert.equal(before.peakGap, 20000);
  assert.equal(before.peakMonth, 6);
  assert.equal(before.shortfall, 0);
  assert.deepEqual(before.ledger[6], {
    received: 200000,
    due: 10000,
    left: 170000,
  });
  assert.equal(between.peakGap, 164000);
  assert.equal(between.ledger[6].received, 0);
  for (const wait of [-1, 0.5, 121, NaN, Infinity]) {
    assert.throws(() => familyRunway([], 0, 0, 0, { workWait: wait }));
    assert.throws(() => familyRunway([], 0, 0, 0, { personalWait: wait }));
  }
});

test("minimum cash matches an exhaustive savings search with independent claim dates", async () => {
  const { familyRunway } = await import("../src/transition.ts");
  const costs = [
    { monthly: 3, months: 4 },
    { monthly: 2, months: 2 },
  ];
  for (let personalWait = 0; personalWait <= 5; personalWait++)
    for (let workWait = 0; workWait <= 5; workWait++)
      for (let savings = 0; savings <= 16; savings++)
        for (const work of [0, 6, 12]) {
          const r = familyRunway(costs, savings, 5, work, {
            personalWait,
            workWait,
          });
          // Independent cumulative bill totals and trial top-ups, no running balance.
          const bills = [5, 10, 13, 16];
          const firstMiss = (extra: number) =>
            bills.findIndex(
              (cost, i) =>
                cost >
                savings +
                  extra +
                  (i >= personalWait ? 5 : 0) +
                  (i >= workWait ? work : 0),
            );
          let minimum = 0;
          while (minimum <= 16 && firstMiss(minimum) !== -1) minimum++;
          assert.equal(r.peakGap, minimum);
          assert.equal(r.funded, firstMiss(0) === -1 ? 4 : firstMiss(0));
          assert.equal(r.shortfall, Math.max(0, 16 - savings - 5 - work));
          assert.ok(r.peakGap >= r.shortfall);
        }
});

test("a single reserve meets the selected target in every applicable job period", async () => {
  const { compareJobs, coverBreak, firstJobExample, fundingTarget } =
    await import("../src/transition.ts");
  const sample = compareJobs(firstJobExample)!;
  const joined = coverBreak(firstJobExample.last, "2027-06-01");
  assert.equal(fundingTarget(sample, joined, 6).extra, 0);
  assert.equal(fundingTarget(sample, null, 6).extra, 20000);
  assert.equal(fundingTarget(sample, null, 24).extra, 164000);
  for (const bad of [0, -1, 1.5, 25, NaN])
    assert.throws(() => fundingTarget(sample, null, bad));
  for (const workWait of [0, 4, 6, 12])
    for (const personalWait of [0, 5, 12])
      for (const first of ["", "2027-05-25", "2027-06-01", "2027-06-15"])
        for (let months = 1; months <= 24; months++) {
          const v = {
            ...firstJobExample,
            first,
            workWait,
            personalWait,
            personal: "25000",
            next: "32000",
          };
          const range = coverBreak(v.last, first);
          const target = fundingTarget(compareJobs(v)!, range, months);
          const stages =
            first === "" || first === "2027-06-15"
              ? (["before", "between", "after"] as const)
              : (["before", "after"] as const);
          assert.deepEqual(
            target.rows.map((r) => r.stage),
            stages,
          );
          const works = (add: number) => {
            const revised = compareJobs({
              ...v,
              savings: String(Number(v.savings) + add),
            })!;
            return stages.every((s) => revised[s].funded >= months);
          };
          assert.ok(works(target.extra));
          if (target.extra) assert.ok(!works(target.extra - 1));
        }
});

test("live dates roll over in India and a delayed one-time bill affects exactly its month", async () => {
  const { upcomingExample, indiaToday, compareJobs, ownValues } =
    await import("../src/transition.ts");
  assert.equal(indiaToday(new Date("2031-05-31T18:30:00Z")), "2031-06-01");
  assert.equal(upcomingExample("2031-05-31").last, "2031-05-31");
  assert.equal(upcomingExample("2031-06-01").first, "2032-06-15");
  const v = {
    ...ownValues,
    bills: [
      { name: "Fees", amount: "9000", start: 3, months: 1 },
      { name: "Rent", amount: "3000", start: 2, months: 3 },
    ],
  };
  const plan = compareJobs(v, 6000)!.between;
  assert.deepEqual(
    plan.ledger.map((b) => b.due),
    [0, 3000, 12000, 3000],
  );
  assert.equal(plan.funded, 2);
  assert.equal(plan.peakGap, 12000);
  assert.equal(
    compareJobs({ ...v, bills: [{ ...v.bills[0], amount: "-1" }] }),
    null,
  );
  assert.throws(() =>
    compareJobs({ ...v, bills: [{ ...v.bills[0], start: 0 }] }),
  );
  assert.equal(compareJobs(v)!.between.resources, 0);
});

test("every valid income period applies only to selected months and adjustments precede it", () => {
  for (let start = 0; start < 12; start++)
    for (let end = start; end < 12; end++) {
      const period = { start, end };
      const base = analyse(exampleProfile, 100, false, period);
      const adjusted = analyse(exampleProfile, 100, true, period);
      assert.ok(adjusted.totalShortfall <= base.totalShortfall);
      adjusted.rows.forEach((row, i) => {
        assert.equal(
          row.income,
          i >= start && i <= end ? 0 : exampleProfile.income[i],
        );
        if (i >= start) assert.equal(row.extra, 0);
      });
    }
  assert.throws(() => analyse(exampleProfile, 50, true, { start: 4, end: 3 }));
  assert.match(
    report(exampleProfile, 100, false, { start: 0, end: 1 }),
    /January–February income reduction: 100%/,
  );
});

import {
  languages,
  normalizeDigits,
  savingsPath,
  isLanguage,
} from "../src/guide";
import guideStrings from "../src/guide-strings.json" with { type: "json" };

test("every guide language has a complete catalogue and native digit input", () => {
  assert.deepEqual(Object.keys(guideStrings), Object.keys(languages));
  for (const [code, pack] of Object.entries(guideStrings)) {
    assert.ok(isLanguage(code));
    assert.deepEqual(Object.keys(pack), Object.keys(guideStrings.en));
    for (const text of Object.values(pack)) assert.ok(text.trim());
  }
  assert.equal(isLanguage("constructor"), false);
  assert.equal(normalizeDigits("०১੨૩୪௫౬೭൮۹٠"), "01234567890");
  assert.equal(normalizeDigits("-૧.૫"), "-1.5");
});
test("monthly savings count actual deposit dates through the last covered day", () => {
  assert.deepEqual(savingsPath(100, 30, "2028-02-29", "2028-01-31"), {
    required: 4,
    deposits: 1,
    remaining: 70,
  });
  assert.equal(savingsPath(100, 30, "2028-02-28", "2028-01-31").deposits, 0);
  assert.equal(savingsPath(100, 30, "2028-03-30", "2028-01-31").deposits, 1);
  assert.equal(savingsPath(100, 30, "2027-02-28", "2027-01-31").deposits, 1);
  assert.deepEqual(savingsPath(100, 0, "", "2027-01-01"), {
    required: null,
    deposits: null,
    remaining: null,
  });
  assert.deepEqual(savingsPath(0, 0, "2026-01-01", "2027-01-01"), {
    required: 0,
    deposits: 0,
    remaining: 0,
  });
  assert.equal(savingsPath(100, 30, "2027-05-01", "2027-01-01").remaining, 0);
  assert.throws(() => savingsPath(100, -1, "", "2027-01-01"));
});

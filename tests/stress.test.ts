import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compareJobs,
  coverBreak,
  firstJobExample,
  fundingTarget,
} from "../src/transition";
import { delayTable, stressModel, stressCsv } from "../src/stress";
import { depositSchedule, depositCalendar } from "../src/guide";
test("stress matrix matches ledger replay for staggered costs, every delay pair and preview", () => {
  for (const [last, first] of [
    ["", ""],
    ["2028-04-30", "2028-05-01"],
    ["2028-04-30", "2028-05-10"],
  ]) {
    for (const cash of [0, 10000, 500000])
      for (const months of [1, 6, 12, 24]) {
        const v = {
          ...firstJobExample,
          last,
          first,
          personal: "23000",
          current: "39000",
          personalWait: 3,
          workWait: 7,
          bills: [{ name: "Secret", start: 4, months: 3, amount: "12000" }],
        };
        const range = coverBreak(last, first);
        const base = compareJobs(v, cash)!;
        const model = stressModel(v, base, range, months, cash);
        assert.equal(model.extra, fundingTarget(base, range, months).extra);
        assert.equal(model.bridge + model.uncovered, model.extra);
        assert.ok(model.bridge >= 0);
        for (let p = 0; p <= 12; p++)
          for (let w = 0; w <= 12; w++) {
            const plans = compareJobs(
              { ...v, personalWait: p, workWait: w },
              cash,
            )!;
            for (const { stage, extra, funded } of fundingTarget(
              plans,
              range,
              months,
            ).rows) {
              const trial = model.evaluate(stage, p, w);
              assert.equal(trial.extra, extra);
              assert.equal(trial.first, funded === months ? null : funded + 1);
              assert.ok(trial.bridge >= 0);
              assert.equal(trial.uncovered + trial.bridge, trial.extra);
              if (extra)
                assert.equal(plans[stage].ledger[trial.peak! - 1].left, -extra);
              if (w) assert.ok(model.evaluate(stage, p, w - 1).extra <= extra);
              if (p) assert.ok(model.evaluate(stage, p - 1, w).extra <= extra);
            }
          }
        const csv = stressCsv(model);
        assert.equal(
          csv.trim().split("\r\n").length,
          1 + 169 * model.stages.length,
        );
        assert.ok(!csv.includes("Secret"));
      }
  }
});
test("delay comparison removes inactive axes and rejects invalid selections", () => {
  const v = firstJobExample;
  const model = stressModel(v, compareJobs(v)!, null, 6);
  assert.equal(delayTable(model, "between").rows.flat().length, 1);
  assert.equal(delayTable(model, "before").rows.flat().length, 7);
  assert.throws(() => model.evaluate("after", 13, 1));
  assert.throws(() => stressModel(v, compareJobs(v)!, null, 0));
  assert.throws(() => stressModel(v, compareJobs(v)!, null, 25));
});
test("deposit reminders clip February, recover original day, and never overfund", () => {
  const schedule = depositSchedule(100, 30, "2028-06-30", "2028-01-31");
  assert.deepEqual(
    schedule.entries.map((e) => e.date),
    ["2028-02-29", "2028-03-31", "2028-04-30", "2028-05-31"],
  );
  assert.deepEqual(
    schedule.entries.map((e) => e.amount),
    [30, 30, 30, 10],
  );
  assert.equal(schedule.entries.at(-1)?.remaining, 0);
  const partial = depositSchedule(100, 30, "2027-03-30", "2027-01-31");
  assert.deepEqual(partial.entries, [
    { date: "2027-02-28", amount: 30, remaining: 70 },
  ]);
  assert.equal(
    depositSchedule(100, 0, "2028-04-01", "2027-02-01").entries.length,
    0,
  );
  assert.equal(depositSchedule(100, 1, "", "2027-02-01").count, 0);
  assert.equal(
    depositSchedule(500, 1, "2099-06-01", "2027-02-01").entries.length,
    120,
  );
  assert.throws(() => depositCalendar([]));
  const cal = depositCalendar(
    schedule.entries,
    new Date("2028-01-31T00:00:00Z"),
  );
  assert.equal(cal.match(/CLASS:PRIVATE/g)?.length, 4);
  assert.match(cal, /DTSTART;VALUE=DATE:20280531\r\n/);
  assert.equal(new Set(cal.match(/UID:.+/g)).size, 4);
});

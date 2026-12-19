import { analyse, months, type Profile } from "./domain";

export type PaydaySettings = {
  year: number;
  payday: number;
  dueDay: number;
  delay: number;
  // When present, specific months replace the usual expected payday.
  overrides?: Partial<Record<number, number>>;
};

export function defaultPaydays(): PaydaySettings {
  return {
    year: new Date().getFullYear() + 1,
    payday: 5,
    dueDay: 10,
    delay: 7,
  };
}

const dayMs = 86400000;
const iso = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10);

function dateInMonth(year: number, index: number, day: number) {
  return (
    Math.min(Date.UTC(year, index, day), Date.UTC(year, index + 1, 0)) / dayMs
  );
}

function prefix(values: number[]) {
  const sums = [0];
  for (const value of values) sums.push(sums[sums.length - 1] + value);
  return sums;
}

// Deadlines are chronological. At the worst allowed delay, exactly 'count'
// deposits have arrived. Equality with the due date is too late.
type Deadline = { count: number; due: number };

export function repairDeadlines(
  planned: number[],
  capacity: number[],
  reserve: number,
  deadlines: Deadline[],
) {
  const n = planned.length;
  const base = prefix(planned);
  const caps = prefix(capacity);
  const total = base[n];
  let extra = 0;
  let bindingIndex = -1;
  deadlines.forEach(({ count, due }, index) => {
    const deficit = due - reserve - Math.min(total, caps[count]);
    if (deficit > extra) {
      extra = deficit;
      bindingIndex = index;
    }
  });
  // Lift is the cumulative amount saved earlier than in the original plan.
  // Its required peak is a lower bound on total rupees that must be moved.
  const lift = Array<number>(n + 1).fill(0);
  for (const { count, due } of deadlines) {
    lift[count] = Math.max(lift[count], due - reserve - extra - base[count]);
  }
  const moved = Math.max(...lift);
  const peak = lift.indexOf(moved);
  // Reach the peak by adding only as late as capacity allows. Then release
  // the difference as early as possible without missing any later deadline.
  for (let i = 1; i <= peak; i++) lift[i] = Math.max(lift[i], lift[i - 1]);
  for (let i = peak; i > 0; i--)
    lift[i - 1] = Math.max(
      lift[i - 1],
      lift[i] - (capacity[i - 1] - planned[i - 1]),
    );
  for (let i = n - 1; i >= peak; i--) lift[i] = Math.max(lift[i], lift[i + 1]);
  for (let i = peak + 1; i <= n; i++)
    lift[i] = Math.max(lift[i], lift[i - 1] - planned[i - 1]);
  const revised = planned.map((target, i) => target + lift[i + 1] - lift[i]);
  return { extra, moved, revised, bindingIndex };
}

// For each premium, identify the last deposit required to pay it. Its slack
// in whole days limits how late *all* deposits may be. Null means cash alone
// covers the entire year. A negative result means even on-time pay falls short.
function tolerance(
  expected: number[],
  dueDates: number[],
  premium: number,
  deposits: number[],
  cash: number,
) {
  let limit = Infinity;
  let index = 0;
  for (const [i, date] of dueDates.entries()) {
    const required = (i + 1) * premium;
    while (cash < required && index < deposits.length)
      cash += deposits[index++];
    if (cash < required) return -1;
    if (index > 0) limit = Math.min(limit, date - expected[index - 1] - 1);
  }
  return limit === Infinity ? null : Math.max(-1, limit);
}

export function paydayCheck(profile: Profile, settings: PaydaySettings) {
  const { year, payday, dueDay, delay, overrides = {} } = settings;
  function check(value: number, low: number, high: number) {
    if (!Number.isInteger(value) || value < low || value > high)
      throw new Error("Invalid payday settings");
  }
  check(year, 2000, 9998);
  check(payday, 1, 31);
  check(dueDay, 1, 31);
  check(delay, 0, 60);
  for (const [i, day] of Object.entries(overrides)) {
    check(Number(i), 0, 11);
    check(day!, 1, 31);
  }
  const baseline = analyse(profile);
  const original = baseline.rows.map((r) => r.planned);
  const capacity = profile.income.map((income) =>
    Math.floor(Math.max(0, income - profile.expenses) / 5),
  );
  const expected = months.map((_, i) =>
    dateInMonth(year, i, overrides[i] ?? payday),
  );
  const latest = expected.map((date) => date + delay);
  const dueDates = months.map((_, i) => dateInMonth(year, i, dueDay));
  let count = 0;
  const deadlines = dueDates.map((date, i) => {
    while (count < latest.length && latest[count] < date) count++;
    return { count, due: (i + 1) * profile.premium };
  });
  const { extra, moved, revised, bindingIndex } = repairDeadlines(
    original,
    capacity,
    profile.reserve,
    deadlines,
  );
  const before = prefix(original),
    after = prefix(revised);
  const rows = deadlines.map(({ count, due }, i) => ({
    month: months[i],
    expected: iso(expected[i]),
    latest: iso(latest[i]),
    date: iso(dueDates[i]),
    original: original[i],
    revised: revised[i],
    capacity: capacity[i],
    due,
    originalCleared: before[count],
    revisedCleared: after[count],
    originalMargin: profile.reserve + before[count] - due,
    revisedMargin: profile.reserve + extra + after[count] - due,
  }));
  return {
    settings,
    rows,
    extra,
    moved,
    bindingIndex,
    reserve: profile.reserve,
    premium: profile.premium,
    annual: baseline.contributed,
    firstGap: rows.findIndex((r) => r.originalMargin < 0),
    unchangedExtra: Math.max(0, ...rows.map((r) => -r.originalMargin)),
    beforeDays: tolerance(
      expected,
      dueDates,
      profile.premium,
      original,
      profile.reserve,
    ),
    afterDays: tolerance(
      expected,
      dueDates,
      profile.premium,
      revised,
      profile.reserve + extra,
    ),
  };
}

export function paydayCsv(result: ReturnType<typeof paydayCheck>) {
  return (
    [
      "earning_month,expected_payday,latest_payday,delay_days,monthly_capacity_inr,original_saving_inr,revised_saving_inr,strictly_before_due_date,premium_inr,opening_reserve_inr,additional_opening_reserve_inr,cumulative_due_inr,original_cleared_inr,revised_cleared_inr,original_margin_inr,revised_margin_inr",
      ...result.rows.map((row) =>
        [
          row.month,
          row.expected,
          row.latest,
          result.settings.delay,
          row.capacity,
          row.original,
          row.revised,
          row.date,
          result.premium,
          result.reserve,
          result.extra,
          row.due,
          row.originalCleared,
          row.revisedCleared,
          row.originalMargin,
          row.revisedMargin,
        ].join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}

import { analyse, months, type Profile } from "./domain";

export type Shock = { start: number; end: number; drop: number };
export const shocks: Shock[] = [];
for (let start = 0; start < 12; start++)
  for (let end = start; end < 12; end++)
    for (let drop = 10; drop <= 100; drop += 10)
      shocks.push({ start, end, drop });

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

// Move existing targets only. The schedule is fixed before any shock is known.
function shift(profile: Profile, base: number[], percent: number) {
  const targets = base.slice();
  for (let i = 0; i < 11; i++) {
    const capacity = Math.floor(
      Math.max(0, profile.income[i] - profile.expenses) / 5,
    );
    let free = Math.floor(((capacity - base[i]) * percent) / 100);
    for (let j = 11; j > i && free > 0; j--) {
      const move = Math.min(free, targets[j]);
      targets[i] += move;
      targets[j] -= move;
      free -= move;
    }
  }
  return targets;
}
function capacity(profile: Profile, s: Shock) {
  return profile.income.map((value, i) => {
    const income =
      i >= s.start && i <= s.end
        ? Math.round((value * (100 - s.drop)) / 100)
        : value;
    return Math.floor(Math.max(0, income - profile.expenses) / 5);
  });
}
function replay(
  profile: Profile,
  targets: number[],
  caps: number[],
  detail = false,
) {
  let balance = profile.reserve,
    gap = 0,
    first = -1;
  const rows: { deposit: number; balance: number; miss: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const deposit = Math.min(targets[i], caps[i]);
    const remaining = balance + deposit - profile.premium;
    const miss = Math.max(0, -remaining);
    if (miss && first < 0) first = i;
    gap += miss;
    balance = Math.max(0, remaining);
    if (detail) rows.push({ deposit, balance, miss });
  }
  return { gap, first, rows };
}

export function experiment(profile: Profile) {
  const base = analyse(profile).rows.map((r) => r.planned);
  const cases = shocks.map((s) => {
    const caps = capacity(profile, s);
    return { ...s, caps, a: replay(profile, base, caps) };
  });
  const variants = Array.from({ length: 21 }, (_, index) => {
    const percent = index * 5;
    const targets = shift(profile, base, percent);
    const gaps = cases.map((s) => replay(profile, targets, s.caps).gap);
    return {
      percent,
      targets,
      peak: Math.max(...targets),
      worst: Math.max(...gaps),
      passes: gaps.filter((x) => !x).length,
      total: sum(gaps),
    };
  });
  const best = [...variants].sort(
    (a, b) =>
      b.passes - a.passes ||
      a.total - b.total ||
      a.peak - b.peak ||
      a.percent - b.percent,
  )[0];
  function compare(percent: number) {
    const b = variants[percent / 5];
    if (!b) throw Error("Choose a shift from 0 to 100 in steps of five.");
    const results = cases.map((s) => {
      const outcome = replay(profile, b.targets, s.caps);
      return { ...s, b: outcome, delta: s.a.gap - outcome.gap };
    });
    const wins = results.filter((s) => s.delta > 0).length;
    const losses = results.filter((s) => s.delta < 0).length;
    return {
      a: variants[0],
      b,
      results,
      wins,
      losses,
      ties: results.length - wins - losses,
      gain: results.reduce((a, c) => (c.delta > a.delta ? c : a)),
      risk: results.reduce((a, c) => (c.delta < a.delta ? c : a)),
      inspect(s: Shock) {
        const caps = capacity(profile, s);
        return {
          caps,
          a: replay(profile, base, caps, true),
          b: replay(profile, b.targets, caps, true),
        };
      },
    };
  }
  return { best, compare, budget: sum(base) };
}

export function comparisonCsv(
  run: ReturnType<ReturnType<typeof experiment>["compare"]>,
) {
  return [
    "shift_pct,drop_pct,start,end,a_gap_inr,b_gap_inr,a_first_gap,b_first_gap,gap_reduction_inr",
    ...run.results.map((r) =>
      [
        run.b.percent,
        r.drop,
        months[r.start],
        months[r.end],
        r.a.gap,
        r.b.gap,
        months[r.a.first] ?? "",
        months[r.b.first] ?? "",
        r.delta,
      ].join(","),
    ),
    "",
  ].join("\r\n");
}

export function scheduleCsv(
  run: ReturnType<ReturnType<typeof experiment>["compare"]>,
  shock: Shock,
) {
  const detail = run.inspect(shock);
  return [
    "month,shift_pct,drop_pct,capacity_inr,a_target_inr,b_target_inr,a_deposit_inr,b_deposit_inr,a_reserve_inr,b_reserve_inr,a_gap_inr,b_gap_inr",
    ...months.map((m, i) => {
      const a = detail.a.rows[i],
        b = detail.b.rows[i];
      return [
        m,
        run.b.percent,
        i >= shock.start && i <= shock.end ? shock.drop : 0,
        detail.caps[i],
        run.a.targets[i],
        run.b.targets[i],
        a.deposit,
        b.deposit,
        a.balance,
        b.balance,
        a.miss,
        b.miss,
      ].join(",");
    }),
    "",
  ].join("\r\n");
}

import { analyse, type Profile, type DipPeriod } from "./domain";

// For a fixed schedule, the funded cases form an initial interval of drops.
// The target never changes, and capacity only falls as the shock grows.
export function limitFor(profile: Profile, period: DipPeriod) {
  let low = -1,
    high = 101;
  while (high - low > 1) {
    const mid = Math.floor((high + low) / 2);
    if (analyse(profile, mid, false, period).totalShortfall) high = mid;
    else low = mid;
  }
  return low;
}

export function answer(profile: Profile, period: DipPeriod, drop: number) {
  if (!Number.isInteger(drop)) throw Error("Use a whole percentage.");
  const plan = analyse(profile, drop, false, period);
  const rows = plan.rows.map((r) => ({
    deposit: r.contribution,
    miss: r.shortfall,
    spare:
      Math.floor(Math.max(0, r.income - profile.expenses) / 5) - r.contribution,
    extra: 0,
    external: 0,
    balance: 0,
  }));
  // Allocate the latest available spare cash before each uncovered deadline.
  // Later deposits cannot pay an earlier premium. Any residual needs outside cash.
  for (const [i, row] of rows.entries()) {
    let need = row.miss;
    for (let j = i; j >= 0 && need > 0; j--) {
      const source = rows[j];
      const add = Math.min(need, source.spare - source.extra);
      source.extra += add;
      need -= add;
    }
    row.external = need;
  }
  let balance = profile.reserve;
  for (const row of rows) {
    balance += row.deposit + row.extra + row.external - profile.premium;
    row.balance = balance;
  }
  return {
    rows,
    gap: plan.totalShortfall,
    first: rows.findIndex((r) => r.miss > 0),
    extra: rows.reduce((sum, r) => sum + r.extra, 0),
    external: rows.reduce((sum, r) => sum + r.external, 0),
    firstExternal: rows.findIndex((r) => r.external > 0),
  };
}

import { analyse, months, type Profile } from "./domain";

function shortfallForTargets(
  targets: number[],
  capacity: number[],
  premium: number,
  openingReserve: number,
) {
  let reserve = openingReserve;
  let shortfall = 0;
  let firstGap = -1;
  for (let i = 0; i < capacity.length; i++) {
    reserve += Math.min(targets[i], capacity[i]) - premium;
    if (reserve < 0) {
      if (firstGap < 0) firstGap = i;
      shortfall -= reserve;
      reserve = 0;
    }
  }
  return { shortfall, firstGap };
}

function scheduleDeposits(
  capacity: number[],
  premium: number,
  openingReserve: number,
) {
  let reserve = openingReserve;
  return capacity.map((cap, i) => {
    const remaining = premium * (capacity.length - i);
    const deposit = Math.min(cap, Math.max(0, remaining - reserve));
    reserve = Math.max(0, reserve + deposit - premium);
    return deposit;
  });
}

export function stressTest(profile: Profile, drop: number) {
  if (!Number.isInteger(drop) || drop < 0 || drop > 100)
    throw new Error("Invalid income reduction");
  const baseline = analyse(profile);
  const targets = baseline.rows.map((row) => row.planned);
  const scenarios = Array.from({ length: 10 }, (_, start) => {
    const capacity = profile.income.map((income, i) => {
      const stressed =
        i >= start && i < start + 3
          ? Math.round((income * (100 - drop)) / 100)
          : income;
      return Math.floor(Math.max(0, stressed - profile.expenses) / 5);
    });

    // Every premium deadline needs enough funding in the prefix ending there.
    let cumulativeCapacity = 0;
    let minimumReserve = 0;
    let bindingMonth = 0;
    capacity.forEach((cap, i) => {
      cumulativeCapacity += cap;
      const required = profile.premium * (i + 1) - cumulativeCapacity;
      if (required > minimumReserve) {
        minimumReserve = required;
        bindingMonth = i;
      }
    });
    const adaptive = scheduleDeposits(
      capacity,
      profile.premium,
      profile.reserve,
    );
    const accelerated = Math.max(
      0,
      ...adaptive.map(
        (deposit, i) => deposit - Math.min(capacity[i], targets[i]),
      ),
    );
    return {
      start,
      window: months[start] + "–" + months[start + 2],
      minimumReserve,
      bindingMonth,
      fixed: shortfallForTargets(
        targets,
        capacity,
        profile.premium,
        profile.reserve,
      ),
      adaptive: shortfallForTargets(
        adaptive,
        capacity,
        profile.premium,
        profile.reserve,
      ),
      capacity,
      deposits: adaptive,
      accelerated,
    };
  });
  const worst = scenarios.reduce((a, b) =>
    a.minimumReserve >= b.minimumReserve ? a : b,
  );
  return {
    scenarios,
    worst,
    originalReserve: Math.max(
      ...scenarios.map(
        (s) =>
          shortfallForTargets(targets, s.capacity, profile.premium, 0)
            .shortfall,
      ),
    ),
    topUp: Math.max(0, worst.minimumReserve - profile.reserve),
    fixedPasses: scenarios.filter((s) => s.fixed.shortfall === 0).length,
    adaptivePasses: scenarios.filter((s) => s.adaptive.shortfall === 0).length,
  };
}

export function stressTestCsv(
  test: ReturnType<typeof stressTest>,
  drop: number,
  profile: Profile,
) {
  const lines = [
    "drop_pct,shock_window,month,premium_inr,opening_reserve_inr,base_target_inr,savings_capacity_inr,adaptive_deposit_inr,base_annual_gap_inr,adaptive_annual_gap_inr,minimum_opening_reserve_inr",
  ];
  const baseline = analyse(profile);
  for (const scenario of test.scenarios) {
    for (const [i, month] of months.entries()) {
      lines.push(
        [
          drop,
          scenario.window,
          month,
          profile.premium,
          profile.reserve,
          baseline.rows[i].planned,
          scenario.capacity[i],
          scenario.deposits[i],
          scenario.fixed.shortfall,
          scenario.adaptive.shortfall,
          scenario.minimumReserve,
        ].join(","),
      );
    }
  }
  return lines.join("\r\n") + "\r\n";
}

type StressResult = ReturnType<typeof stressTest>;

export function reserveForMonthlyCap(
  test: StressResult,
  premium: number,
  monthlyCap: number,
) {
  if (!Number.isSafeInteger(monthlyCap) || monthlyCap < 0) {
    throw new Error("Enter a nonnegative whole-rupee monthly savings limit");
  }
  let minimumReserve = 0;
  let bindingWindow = test.scenarios[0].window;
  let bindingMonth = 0;
  const requiredByWindow = test.scenarios.map(({ capacity, window }) => {
    let balance = 0;
    let required = 0;
    capacity.forEach((monthCapacity, index) => {
      balance += Math.min(monthCapacity, monthlyCap) - premium;
      required = Math.max(required, -balance);
      if (-balance > minimumReserve) {
        minimumReserve = -balance;
        bindingWindow = window;
        bindingMonth = index;
      }
    });
    return required;
  });
  return { minimumReserve, bindingWindow, bindingMonth, requiredByWindow };
}

function minimumMonthlyCap(
  profile: Profile,
  test: StressResult,
  reserve: number,
) {
  let low = 0;
  let high = Math.min(
    profile.premium * 12,
    Math.max(...test.scenarios.flatMap(({ capacity }) => capacity)),
  );
  // The required opening reserve never increases as the cap rises.
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (
      reserveForMonthlyCap(test, profile.premium, mid).minimumReserve <= reserve
    )
      high = mid;
    else low = mid + 1;
  }
  return low;
}

export function buildSavingsSchedule(
  profile: Profile,
  test: StressResult,
  scenarioIndex: number,
  savingsLimit?: number,
) {
  const premium = profile.premium;
  const selected = test.scenarios[scenarioIndex];
  const defaultReserve = Math.max(profile.reserve, test.worst.minimumReserve);
  const monthlyCap =
    savingsLimit ?? minimumMonthlyCap(profile, test, defaultReserve);
  const protection = reserveForMonthlyCap(test, premium, monthlyCap);
  const openingReserve = Math.max(profile.reserve, protection.minimumReserve);
  const original = analyse(profile).rows.map(({ planned }, i) =>
    Math.min(planned, selected.capacity[i]),
  );
  const deposits = scheduleDeposits(
    selected.capacity.map((capacity) => Math.min(capacity, monthlyCap)),
    premium,
    openingReserve,
  );
  let balance = openingReserve;
  const rows = deposits.map((deposit, i) => {
    balance += deposit - premium;
    return {
      month: months[i],
      original: original[i],
      deposit,
      capacity: selected.capacity[i],
      premium,
      closingReserve: balance,
    };
  });
  return {
    openingReserve,
    monthlyCap,
    ...protection,
    currentPasses: protection.requiredByWindow.filter(
      (reserve) => reserve <= profile.reserve,
    ).length,
    originalGap: shortfallForTargets(
      original,
      selected.capacity,
      premium,
      openingReserve,
    ).shortfall,
    uncappedPeak: Math.max(
      ...test.scenarios.flatMap(({ capacity }) =>
        scheduleDeposits(capacity, premium, openingReserve),
      ),
    ),
    rows,
  };
}

export function savingsScheduleCsv(
  drop: number,
  window: string,
  schedule: ReturnType<typeof buildSavingsSchedule>,
) {
  const header =
    "drop_pct,shock_window,month,starting_reserve_inr,monthly_cap_inr,savings_capacity_inr,original_set_aside_inr,revised_set_aside_inr,premium_inr,revised_closing_reserve_inr";
  return (
    [
      header,
      ...schedule.rows.map((row) =>
        [
          drop,
          window,
          row.month,
          schedule.openingReserve,
          schedule.monthlyCap,
          row.capacity,
          row.original,
          row.deposit,
          row.premium,
          row.closingReserve,
        ].join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}

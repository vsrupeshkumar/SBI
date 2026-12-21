import { z } from "zod";

const money = z.number().int().min(0).max(100_000_000);
export const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(50),
    city: z.string().trim().min(1).max(50),
    income: z.array(money).length(12),
    expenses: money,
    premium: money,
    reserve: money,
    cover: money,
    debt: money,
    savings: money,
    supportYears: z.number().int().min(1).max(40),
    checklist: z.array(z.boolean()).length(5),
    example: z.boolean(),
  })
  .strict();
export type Profile = z.infer<typeof profileSchema>;
export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export const checklistLabels = [
  "Locate the policy and insurer contact details",
  "Check the registered nominee with the insurer",
  "Tell your nominee where the policy is stored",
  "Review the insurer’s claim document checklist",
  "Walk through the first claim steps together",
];
export const exampleProfile: Profile = {
  name: "Sharma",
  city: "Pune",
  income: [
    30000, 28000, 42000, 45000, 38000, 26000, 24000, 32000, 44000, 56000, 48000,
    40000,
  ],
  expenses: 26000,
  premium: 1200,
  reserve: 2400,
  cover: 5000000,
  debt: 800000,
  savings: 500000,
  supportYears: 15,
  checklist: [true, true, false, false, false],
  example: true,
};
export type DipPeriod = { start: number; end: number };
export const defaultPeriod: DipPeriod = { start: 5, end: 7 };
export function validPeriod({ start, end }: DipPeriod) {
  return (
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    start <= end &&
    end < months.length
  );
}
export function periodLabel({ start, end }: DipPeriod, long = false) {
  const name = (i: number) =>
    long
      ? new Intl.DateTimeFormat("en-GB", {
          month: "long",
          timeZone: "UTC",
        }).format(new Date(Date.UTC(2000, i, 1)))
      : months[i];
  return start === end ? name(start) : name(start) + "–" + name(end);
}
export function analyse(
  profile: Profile,
  shock = 0,
  prepare = false,
  period = defaultPeriod,
) {
  if (!validPeriod(period)) throw new Error("Invalid income period");
  profileSchema.parse(profile);
  if (!Number.isFinite(shock) || shock < 0 || shock > 100)
    throw new Error("Invalid income shock");
  // Forecast contributions follow disposable income. Never allocate over 20% of surplus.
  const capacities = profile.income.map((v) =>
    Math.floor(Math.max(0, v - profile.expenses) * 0.2),
  );
  const capacityTotal = capacities.reduce((a, b) => a + b, 0);
  const annualPremium = profile.premium * 12;
  const target = Math.min(annualPremium, capacityTotal);
  const planned = capacities.map((v) =>
    capacityTotal ? Math.floor((target * v) / capacityTotal) : 0,
  );
  let remainder = target - planned.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 12 && remainder > 0; i++)
    if (planned[i] < capacities[i]) {
      planned[i]++;
      remainder--;
    }
  // Repair prefix funding deficits: future savings cannot pay a past premium.
  // Move later contributions into earlier spare capacity without increasing the budget.
  for (let due = 0; due < 12; due++) {
    let deficit = Math.max(
      0,
      profile.premium * (due + 1) -
        profile.reserve -
        planned.slice(0, due + 1).reduce((a, b) => a + b, 0),
    );
    for (let earlier = due; earlier >= 0 && deficit > 0; earlier--) {
      for (let later = 11; later > due && deficit > 0; later--) {
        const move = Math.min(
          deficit,
          capacities[earlier] - planned[earlier],
          planned[later],
        );
        planned[earlier] += move;
        planned[later] -= move;
        deficit -= move;
      }
    }
  }
  // Run the original plan first. The optional alternative can use only unused
  // capacity before the selected period. Never count income after an unpaid month against it.
  const topUps = Array<number>(12).fill(0);
  if (prepare && shock > 0) {
    const base = analyse(profile, shock, false, period);
    let budget = annualPremium - base.contributed;
    const early = capacities
      .slice(0, period.start)
      .map((cap, i) => ({ i, free: cap - planned[i] }))
      .sort((a, b) => b.free - a.free || a.i - b.i);
    for (const [due, row] of base.rows.entries()) {
      let remaining = Math.min(row.shortfall, budget);
      for (const { i, free } of early) {
        if (!remaining) break;
        if (i > due) continue;
        const extra = Math.min(free - topUps[i], remaining);
        topUps[i] += extra;
        remaining -= extra;
        budget -= extra;
      }
    }
  }
  let reserve = profile.reserve;
  let fixedReserve = profile.reserve;
  const rows = profile.income.map((income, i) => {
    const stressedIncome = Math.round(
      income * (i >= period.start && i <= period.end ? 1 - shock / 100 : 1),
    );
    const capacity = Math.floor(
      Math.max(0, stressedIncome - profile.expenses) * 0.2,
    );
    const contribution = Math.min(planned[i] + topUps[i], capacity);
    const available = reserve + contribution;
    const shortfall = Math.max(0, profile.premium - available);
    reserve = Math.max(0, available - profile.premium);
    const fixedContribution = Math.min(profile.premium, capacity);
    const fixedShortfall = Math.max(
      0,
      profile.premium - fixedReserve - fixedContribution,
    );
    fixedReserve = Math.max(
      0,
      fixedReserve + fixedContribution - profile.premium,
    );
    return {
      month: months[i],
      income: stressedIncome,
      contribution,
      planned: planned[i],
      extra: topUps[i],
      reserve,
      shortfall,
      fixedShortfall,
    };
  });
  const totalShortfall = rows.reduce((a, b) => a + b.shortfall, 0);
  const fixedShortfall = rows.reduce((a, b) => a + b.fixedShortfall, 0);
  const needed = Math.max(
    0,
    profile.expenses * 12 * profile.supportYears +
      profile.debt -
      profile.savings,
  );
  return {
    rows,
    annualPremium,
    extra: topUps.reduce((a, b) => a + b, 0),
    totalShortfall,
    fixedShortfall,
    needed,
    gap: Math.max(0, needed - profile.cover),
    fundedMonths: rows.filter((r) => r.shortfall === 0).length,
    ready: profile.checklist.filter(Boolean).length,
    contributed: rows.reduce((a, b) => a + b.contribution, 0),
    closingReserve: reserve,
  };
}
export function report(
  profile: Profile,
  shock: number,
  prepare = false,
  period = defaultPeriod,
) {
  const a = analyse(profile, shock, prepare, period);
  return `SAATH | Life-cover continuity plan\n${profile.name} household · ${profile.city}\n${profile.example ? "Illustrative example" : "User-entered planning data"}\n\nMonthly premium: INR ${profile.premium}\nOpening earmarked reserve: INR ${profile.reserve}\n${periodLabel(period, true)} income reduction: ${shock}%\n${
    a.extra
      ? "Earlier additions included: " +
        a.rows
          .filter((r) => r.extra)
          .map((r) => r.month + " +INR " + r.extra)
          .join(", ") +
        "\n"
      : ""
  }Funded premium months: ${profile.premium ? a.fundedMonths + "/12" : "Add a premium to calculate"}\nTotal premium funding shortfall: INR ${a.totalShortfall}\nClosing reserve: INR ${a.closingReserve}\n\nMONTH | INCOME | SET ASIDE | CLOSING RESERVE | SHORTFALL (INR)\n${a.rows.map((r) => `${r.month} | ${r.income} | ${r.contribution} | ${r.reserve} | ${r.shortfall}`).join("\n")}\n\nNOMINEE PREPARATION (self-reported)\n${checklistLabels.map((label, i) => `${profile.checklist[i] ? "[x]" : "[ ]"} ${label}`).join("\n")}\n\nILLUSTRATIVE COVER ESTIMATE\nExpenses × 12 × support years + debt − available savings\nINR ${profile.expenses} × 12 × ${profile.supportYears} + ${profile.debt} − ${profile.savings} = ${a.needed}\nEntered cover: INR ${profile.cover}; estimated gap: INR ${a.gap}\n\nMETHOD & LIMITS\nMonthly saving capacity is capped at 20% of income remaining after household expenses. Annual premium contributions start in proportion to forecast capacity; later contributions move into earlier affordable months to repair funding gaps before due dates. The stress scenario keeps this plan and caps contributions by actual capacity. Premium is due after that month’s contribution. Shortfalls are counted as unfunded, never silently carried forward as paid. Reserve excludes emergency savings and earns no interest. Household expense deficits are outside this model. No inflation, investment return, tax or underwriting assumptions. This is a planning aid, not financial advice, insurer verification or a payment. Policy dates, terms, grace periods and claim requirements must be checked with the insurer.\n`;
}

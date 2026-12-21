// Date-only inputs are calendar labels. UTC arithmetic avoids local clock changes.
const day = 86_400_000;
export function calendarDay(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const time = Date.parse(iso + "T00:00:00Z");
  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 10) === iso
    ? time / day
    : null;
}
const label = (n: number) => new Date(n * day).toISOString().slice(0, 10);

export function coverBreak(last: string, first: string) {
  const end = calendarDay(last),
    start = calendarDay(first);
  if (end === null || start === null) return null;
  // Both endpoints are days covered by the corresponding policy.
  const days = Math.max(0, start - end - 1);
  return {
    days,
    from: days ? label(end + 1) : null,
    through: days ? label(start - 1) : null,
  };
}

export function moneyValue(text: string) {
  return /^\d{1,9}$/.test(text) ? Number(text) : null;
}

export function familyRunway(
  costs: { monthly: number; months: number; start?: number }[],
  savings: number,
  personal: number,
  work: number,
  { personalWait = 0, workWait = 0 } = {},
  additionalCash = 0,
) {
  const money = [savings, personal, work, ...costs.map((c) => c.monthly)];
  if (
    !Number.isSafeInteger(additionalCash) ||
    additionalCash < 0 ||
    additionalCash > Number.MAX_SAFE_INTEGER - savings - personal - work ||
    ![personalWait, workWait].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 120,
    ) ||
    !money.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 999999999) ||
    !costs.every(
      ({ months, start = 1 }) =>
        Number.isInteger(months) &&
        months > 0 &&
        Number.isInteger(start) &&
        start >= 1 &&
        start + months - 1 <= 120,
    )
  )
    throw new Error("Invalid support inputs");
  const horizon = Math.max(
    0,
    ...costs
      .filter((c) => c.monthly > 0)
      .map((c) => (c.start ?? 1) + c.months - 1),
  );
  const resources = savings + personal + work + additionalCash;
  let needed = 0,
    funded = 0,
    immediateFunded = 0,
    peakGap = 0,
    peakMonth = 0,
    balance = savings + additionalCash;
  const ledger = Array.from({ length: horizon }, (_, i) => {
    const due = costs.reduce(
      (sum, { start = 1, months, monthly }) =>
        sum + (i + 1 >= start && i + 1 < start + months ? monthly : 0),
      0,
    );
    needed += due;
    if (needed <= resources) immediateFunded++;
    // A wait of N skips exactly N bills. Later payouts can clear arrears
    // but cannot retroactively make a missed payment on time.
    const received =
      (i === personalWait ? personal : 0) + (i === workWait ? work : 0);
    balance += received - due;
    if (-balance > peakGap) {
      peakGap = -balance;
      peakMonth = i + 1;
    }
    if (!peakGap) funded++;
    return { due, received, left: balance };
  });
  return {
    needed,
    resources,
    monthly: ledger[0]?.due ?? 0,
    horizon,
    funded,
    immediateFunded,
    peakGap,
    peakMonth: peakMonth || null,
    // Lifetime deficit after both benefits, even if paid beyond the horizon.
    shortfall: Math.max(0, needed - resources),
    ledger,
  };
}

export type ExtraBill = {
  name: string;
  amount: string;
  start: number;
  months: number;
};
export type SwitchValues = {
  bills: ExtraBill[];
  personalWait: number;
  workWait: number;
  last: string;
  first: string;
  current: string;
  next: string;
  personal: string;
  savings: string;
  household: string;
  householdMonths: number;
  study: string;
  studyMonths: number;
};
export function indiaToday(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    now,
  );
}
export function upcomingExample(today = indiaToday()): SwitchValues {
  const year = Number(today.slice(0, 4)) + (today.slice(5) > "05-31" ? 1 : 0);
  return { ...firstJobExample, last: year + "-05-31", first: year + "-06-15" };
}
// A fixed research fixture keeps the pilot and regression cases reproducible.
export const firstJobExample: SwitchValues = {
  bills: [],
  personalWait: 0,
  workWait: 0,
  last: "2027-05-31",
  first: "2027-06-15",
  current: "200000",
  next: "300000",
  personal: "0",
  savings: "40000",
  household: "7000",
  householdMonths: 24,
  study: "3000",
  studyMonths: 12,
};
export const ownValues: SwitchValues = {
  bills: [],
  personalWait: 0,
  workWait: 0,
  last: "",
  first: "",
  current: "0",
  next: "0",
  personal: "0",
  savings: "0",
  household: "0",
  householdMonths: 24,
  study: "0",
  studyMonths: 12,
};
export function compareJobs(v: SwitchValues, additionalCash = 0) {
  const values = [
    v.household,
    v.study,
    v.savings,
    v.personal,
    v.current,
    v.next,
    ...v.bills.map((b) => b.amount),
  ].map(moneyValue);
  if (!values.every((n) => n !== null)) return null;
  const [home, study, savings, personal, current, next, ...amounts] = values;
  const costs = [
    { monthly: home, months: v.householdMonths },
    { monthly: study, months: v.studyMonths },
    ...v.bills.map(({ start, months }, i) => ({
      monthly: amounts[i],
      start,
      months,
    })),
  ];
  return {
    before: familyRunway(costs, savings, personal, current, v, additionalCash),
    between: familyRunway(costs, savings, personal, 0, v, additionalCash),
    after: familyRunway(costs, savings, personal, next, v, additionalCash),
  };
}

export function checkNextDebit(v: {
  today: string;
  due: string;
  pay: string;
  cash: string;
  essentials: string;
  surplus: string;
  premium: string;
}) {
  const now = calendarDay(v.today),
    due = calendarDay(v.due),
    pay = calendarDay(v.pay);
  const numbers = [v.cash, v.essentials, v.surplus, v.premium].map(moneyValue);
  if (
    now === null ||
    due === null ||
    pay === null ||
    !numbers.every((n) => n !== null)
  )
    return null;
  const [cash, essentials, surplus, premium] = numbers;
  if (premium === 0 || pay <= now) return null;
  // An income entry must be in the future and must clear before the debit.
  // A shortfall in essential funds absorbs new surplus first.
  const free = Math.max(0, cash - essentials);
  const eligible = pay < due ? surplus : 0;
  const gap = Math.max(0, premium - Math.max(0, cash + eligible - essentials));
  return {
    status:
      due <= now
        ? "verify"
        : free >= premium
          ? "ready"
          : gap > 0
            ? "gap"
            : "pending",
    free,
    eligible,
    gap,
    essentialsGap: Math.max(0, essentials - cash),
    remaining: Math.max(0, premium + essentials - cash),
    sameDay: pay === due,
  };
}

export type JobPlans = NonNullable<ReturnType<typeof compareJobs>>;
export type Stage = keyof JobPlans;

export function jobStages(range: ReturnType<typeof coverBreak>): Stage[] {
  // Unknown dates retain the no-employer stress case.
  return range?.days === 0
    ? ["before", "after"]
    : ["before", "between", "after"];
}

export function fundingTarget(
  plans: JobPlans,
  range: ReturnType<typeof coverBreak>,
  months: number,
) {
  if (!Number.isInteger(months) || months < 1 || months > plans.before.horizon)
    throw new RangeError("Target outside the expense period");
  const rows = jobStages(range).map((stage) => {
    const bills = plans[stage].ledger.slice(0, months);
    const extra = bills.reduce((peak, bill) => Math.max(peak, -bill.left), 0);
    return { stage, extra, funded: Math.min(months, plans[stage].funded) };
  });
  // Alternative dates of death are mutually exclusive. One cash reserve
  // can cover each scenario, so the largest deficit sets the target.
  return { months, rows, extra: Math.max(...rows.map((row) => row.extra)) };
}

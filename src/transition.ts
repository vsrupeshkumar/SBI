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
  costs: { monthly: number; months: number }[],
  savings: number,
  personal: number,
  work: number,
) {
  const money = [savings, personal, work, ...costs.map((c) => c.monthly)];
  if (
    !money.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 999999999) ||
    !costs.every(
      (c) => Number.isInteger(c.months) && c.months > 0 && c.months <= 120,
    )
  )
    throw new Error("Invalid support inputs");
  const horizon = Math.max(
    0,
    ...costs.filter((c) => c.monthly > 0).map((c) => c.months),
  );
  const resources = savings + personal + work;
  let needed = 0,
    funded = 0;
  const ledger = Array.from({ length: horizon }, (_, i) => {
    const due = costs.reduce(
      (sum, c) => sum + (c.months > i ? c.monthly : 0),
      0,
    );
    needed += due;
    if (needed <= resources) funded++;
    return { due, left: resources - needed };
  });
  return {
    needed,
    resources,
    monthly: ledger[0]?.due ?? 0,
    horizon,
    funded,
    shortfall: Math.max(0, needed - resources),
    ledger,
  };
}

export type SwitchValues = {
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
export const firstJobExample: SwitchValues = {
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
export function compareJobs(v: SwitchValues) {
  const values = [
    v.household,
    v.study,
    v.savings,
    v.personal,
    v.current,
    v.next,
  ].map(moneyValue);
  if (!values.every((n) => n !== null)) return null;
  const [home, study, savings, personal, current, next] = values;
  const costs = [
    { monthly: home, months: v.householdMonths },
    { monthly: study, months: v.studyMonths },
  ];
  return {
    before: familyRunway(costs, savings, personal, current),
    between: familyRunway(costs, savings, personal, 0),
    after: familyRunway(costs, savings, personal, next),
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

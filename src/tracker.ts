import { z } from "zod";
import { months, type Profile } from "./domain.js";
import { indiaToday } from "./transition.js";

const cash = z.number().int().min(0).max(100_000_000);
const month = z.number().int().min(0).max(11);
export const trackingAction = z
  .object({
    year: z.number().int().min(2000).max(9999),
    revision: z.number().int().nonnegative(),
    householdRevision: z.number().int().nonnegative(),
    requestId: z.string().uuid(),
    change: z.discriminatedUnion("kind", [
      z
        .object({
          kind: z.literal("record"),
          month,
          saved: cash,
          paid: cash,
          opening: cash.optional(),
        })
        .strict(),
      z.object({ kind: z.literal("remove"), month }).strict(),
    ]),
  })
  .strict();
export type Action = z.infer<typeof trackingAction>;
export type Entry = { month: number; due: number; saved: number; paid: number };
export type Book = { revision: number; opening: number; entries: Entry[] };
export const emptyBook = (opening: number): Book => ({
  revision: 0,
  opening,
  entries: [],
});
export function todayParts(iso = indiaToday()) {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) - 1 };
}
export function advance(
  book: Book,
  raw: Action,
  profile: Profile,
  iso = indiaToday(),
): Book {
  const { year, revision, change } = trackingAction.parse(raw);
  if (revision !== book.revision)
    throw Error("This record has changed. Reload to see the latest figures.");
  const now = todayParts(iso);
  if (year > now.year || (year === now.year && change.month > now.month))
    throw Error(
      "Future months are projections. Record a month after it starts.",
    );
  const entries = book.entries.slice();
  let opening = book.opening;
  if (change.kind === "remove") {
    if (entries.at(-1)?.month !== change.month)
      throw Error("Only the most recent entry can be removed.");
    entries.pop();
    if (!entries.length) opening = profile.reserve;
  } else {
    if (!entries.length) {
      if (change.opening === undefined)
        throw Error("Confirm your opening reserve.");
      opening = change.opening;
    } else if (change.opening !== undefined) {
      if (change.month !== entries[0].month)
        throw Error("Only the first entry can change the opening reserve.");
      opening = change.opening;
    }
    const index = entries.length ? change.month - entries[0].month : 0;
    if (index < 0 || index > entries.length)
      throw Error("Record consecutive months in order.");
    const due = entries[index]?.due ?? profile.premium;
    if (!due) throw Error("Set your monthly premium first.");
    if (change.paid > due)
      throw Error("Payment cannot exceed this month's premium.");
    entries[index] = {
      month: change.month,
      due,
      saved: change.saved,
      paid: change.paid,
    };
  }
  let balance = opening;
  for (const entry of entries) {
    balance += entry.saved - entry.paid;
    if (balance < 0)
      throw Error(
        months[entry.month] +
          " payments exceed available cash by ₹" +
          (-balance).toLocaleString("en-IN") +
          ". Check your deposit.",
      );
  }
  return { revision: book.revision + 1, opening, entries };
}

// Saturating every capacity gives the maximum attainable payment at each deadline.
// Find the smallest uniform deposit ceiling that still meets every such prefix.
// Work backwards to defer deposits until needed, without ever using later income.
export function smooth(capacity: number[], due: number, opening: number) {
  const caps = capacity;
  if (
    ![...caps, due, opening].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    caps.length > 12 ||
    [due, ...caps].some((n) => n > 100000000) ||
    opening > 1300000000
  )
    throw Error("Invalid savings inputs");
  let balance = opening;
  const payments = caps.map((cap) => {
    balance += cap;
    const paid = Math.min(balance, due);
    balance -= paid;
    return paid;
  });
  function feasible(limit: number) {
    let available = opening;
    return payments.every(
      (paid, i) => (available += Math.min(limit, caps[i]) - paid) >= 0,
    );
  }
  let lo = 0,
    hi = Math.max(0, ...caps);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (feasible(mid)) hi = mid;
    else lo = mid + 1;
  }
  const deposits = caps.map(() => 0);
  let need = Math.max(0, payments.reduce((sum, p) => sum + p, 0) - opening);
  let tail = 0;
  for (let i = caps.length - 1; i >= 0; i--) {
    // A deposit cannot be delayed past the payment it finances.
    tail += payments[i];
    deposits[i] = Math.min(need, caps[i], lo, tail);
    need -= deposits[i];
    tail -= deposits[i];
  }
  return { deposits, payments, limit: lo };
}

export function project(book: Book, profile: Profile, start: number, drop = 0) {
  if (
    !Number.isInteger(drop) ||
    drop < 0 ||
    drop > 100 ||
    !Number.isInteger(start) ||
    start < 0 ||
    start > 11
  )
    throw Error("Invalid projection");
  let balance = book.opening;
  const rows = book.entries.map((entry) => {
    balance += entry.saved - entry.paid;
    return { ...entry, actual: true, balance, gap: entry.due - entry.paid };
  });
  const reserve = balance;
  const next = rows.length ? rows.at(-1)!.month + 1 : start;
  const capacity = profile.income
    .slice(next)
    .map((income) =>
      Math.floor(
        Math.max(
          0,
          Math.round((income * (100 - drop)) / 100) - profile.expenses,
        ) / 5,
      ),
    );
  const plan = smooth(capacity, profile.premium, reserve);
  for (const [i, saved] of plan.deposits.entries()) {
    const paid = plan.payments[i];
    balance += saved - paid;
    rows.push({
      month: next + i,
      due: profile.premium,
      saved,
      paid,
      balance,
      actual: false,
      gap: profile.premium - paid,
    });
  }
  return {
    rows,
    reserve,
    next,
    limit: plan.limit,
    paid: book.entries.reduce((s, r) => s + r.paid, 0),
    unpaid: book.entries.reduce((s, r) => s + r.due - r.paid, 0),
    shortfall: rows.reduce((s, r) => s + (r.actual ? 0 : r.gap), 0),
    first: rows.find((r) => !r.actual && r.gap > 0)?.month,
  };
}

export function trackingCsv(
  plan: ReturnType<typeof project>,
  year: number,
  drop: number,
) {
  return [
    "year,month,status,premium_inr,deposit_inr,payment_inr,closing_reserve_inr,unfunded_inr,income_drop_percent",
    ...plan.rows.map((r) =>
      [
        year,
        months[r.month],
        r.actual ? "recorded" : "projection",
        r.due,
        r.saved,
        r.paid,
        r.balance,
        r.gap,
        r.actual ? "" : drop,
      ].join(","),
    ),
    "",
  ].join("\r\n");
}

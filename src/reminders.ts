import { indiaToday } from "./transition";
import type { project } from "./tracker";
import type { analyse } from "./domain";

export type Plan = ReturnType<typeof analyse>;

export function reminderFile(
  plan: Plan,
  year: number,
  day: number,
  includeAmounts: boolean,
  now = new Date(),
) {
  return calendar(
    plan.rows.map((r, i) => ({
      month: i,
      contribution: r.contribution,
      shortfall: r.shortfall,
    })),
    year,
    day,
    includeAmounts,
    now,
  );
}
export function trackerReminders(
  plan: ReturnType<typeof project>,
  year: number,
  day: number,
  includeAmounts: boolean,
  now = new Date(),
) {
  const today = indiaToday(now);
  const events = plan.rows
    .filter(
      (r) =>
        !r.actual &&
        r.due > 0 &&
        [
          year,
          String(r.month + 1).padStart(2, "0"),
          String(day).padStart(2, "0"),
        ].join("-") >= today,
    )
    .map((r) => ({ month: r.month, contribution: r.saved, shortfall: r.gap }));
  const file = calendar(events, year, day, includeAmounts, now);
  return { count: events.length, file };
}
function calendar(
  rows: { month: number; contribution: number; shortfall: number }[],
  year: number,
  day: number,
  includeAmounts: boolean,
  now: Date,
) {
  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 9999 ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > 28
  )
    throw new Error("Invalid reminder date");
  const digits = (n: number) => String(n).padStart(2, "0");
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Saath//Premium review//EN",
    "CALSCALE:GREGORIAN",
  ];
  rows.forEach((r) => {
    const date = String(year) + digits(r.month + 1) + digits(day);
    const detail = includeAmounts
      ? (r.contribution
          ? "Set aside INR " + r.contribution + ". "
          : "Review the reserve. ") +
        (r.shortfall ? "Gap INR " + r.shortfall + "." : "Check the due date.")
      : "Review your savings and confirm the due date with your insurer.";
    lines.push(
      "BEGIN:VEVENT",
      "UID:premium-review-" + date + "@saath.invalid",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + date,
      "SUMMARY:Saath - Monthly plan review",
      "DESCRIPTION:" + detail,
      "CLASS:PRIVATE",
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "TRIGGER:PT9H",
      "ACTION:DISPLAY",
      "DESCRIPTION:Review your Saath plan",
      "END:VALARM",
      "END:VEVENT",
    );
  });
  return [...lines, "END:VCALENDAR", ""].join("\r\n");
}

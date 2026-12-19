import type { analyse } from "./domain";

export type Plan = ReturnType<typeof analyse>;

export function reminderFile(
  plan: Plan,
  year: number,
  day: number,
  includeAmounts: boolean,
  now = new Date(),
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
  plan.rows.forEach((r, i) => {
    const date = String(year) + digits(i + 1) + digits(day);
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

import { calendarDay } from "./transition";

export const languages = {
  en: ["English", "English"],
  hi: ["हिन्दी", "Hindi"],
  te: ["తెలుగు", "Telugu"],
  ta: ["தமிழ்", "Tamil"],
  kn: ["ಕನ್ನಡ", "Kannada"],
  ml: ["മലയാളം", "Malayalam"],
  mr: ["मराठी", "Marathi"],
  bn: ["বাংলা", "Bengali"],
  gu: ["ગુજરાતી", "Gujarati"],
  pa: ["ਪੰਜਾਬੀ", "Punjabi"],
  or: ["ଓଡ଼ିଆ", "Odia"],
  ur: ["اردو", "Urdu"],
} as const;
export type Language = keyof typeof languages;
export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(languages, value);
}
export type GuideState = {
  language: Language;
  meanings: boolean;
  step: number;
  monthly: string;
};

export function readLanguage(): Language {
  try {
    const stored = localStorage.getItem("saath.language");
    if (isLanguage(stored)) return stored;
  } catch {}
  return "en";
}
export function rememberLanguage(lang: Language) {
  try {
    localStorage.setItem("saath.language", lang);
  } catch {
    /* Language switches still work in private browsing. */
  }
}

// First deposit is one calendar month from today. Use the original day each
// month, clipped to month end. Deposits on the last insured day count.
export function savingsPath(
  gap: number,
  monthly: number,
  last: string,
  today: string,
) {
  if (
    !Number.isSafeInteger(gap) ||
    gap < 0 ||
    !Number.isSafeInteger(monthly) ||
    monthly < 0 ||
    calendarDay(today) === null
  )
    throw new RangeError("Invalid savings path");
  const required = gap === 0 ? 0 : monthly ? Math.ceil(gap / monthly) : null;
  if (calendarDay(last) === null)
    return { required, deposits: null, remaining: null };
  const [y, m, d] = today.split("-").map(Number);
  const [year, month, day] = last.split("-").map(Number);
  const end = new Date(last + "T00:00:00Z");
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const deposits = Math.max(
    0,
    (year - y) * 12 + month - m - Number(day < Math.min(end.getUTCDate(), d)),
  );
  return {
    required,
    deposits,
    remaining: Math.max(0, gap - deposits * monthly),
  };
}

const zeros = [
  0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66,
];
export function normalizeDigits(value: string) {
  return value.replace(/\p{Nd}/gu, (digit) => {
    const code = digit.codePointAt(0)!;
    const zero = zeros.find((n) => code >= n && code < n + 10);
    return zero === undefined ? digit : String(code - zero);
  });
}

// Re-anchor every date to the original day, so Jan 31 → Feb 28 → Mar 31.
// A single calendar export is bounded to the next ten years.
export function depositSchedule(
  gap: number,
  monthly: number,
  last: string,
  today: string,
) {
  const { required, deposits } = savingsPath(gap, monthly, last, today);
  const count = Math.min(required ?? 0, deposits ?? 0);
  const anchor = new Date(today + "T00:00:00Z");
  const day = anchor.getUTCDate();
  let remaining = gap;
  const entries = Array.from({ length: Math.min(120, count) }, (_, i) => {
    const end = new Date(anchor);
    end.setUTCMonth(anchor.getUTCMonth() + i + 2, 0);
    end.setUTCDate(Math.min(day, end.getUTCDate()));
    const amount = Math.min(monthly, remaining);
    remaining -= amount;
    return { date: end.toISOString().slice(0, 10), amount, remaining };
  });
  return { entries, count };
}

export function depositCalendar(
  entries: ReturnType<typeof depositSchedule>["entries"],
  now = new Date(),
) {
  if (!entries.length || entries.length > 120)
    throw new RangeError("Invalid reminder count");
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Saath//Savings//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const { date } of entries) {
    if (calendarDay(date) === null)
      throw new RangeError("Invalid reminder date");
    const key = date.replaceAll("-", "");
    lines.push(
      "BEGIN:VEVENT",
      "UID:saath-deposit-" + key + "@saath.invalid",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + key,
      "SUMMARY:Saath",
      "CLASS:PRIVATE",
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "TRIGGER:PT9H",
      "ACTION:DISPLAY",
      "DESCRIPTION:Saath",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR", ""].join("\r\n");
}

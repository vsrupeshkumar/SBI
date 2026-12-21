import { analyse, months, type Profile, profileSchema } from "./domain";
export type Change = {
  field: string;
  before: string | boolean | number;
  after: string | boolean | number;
};
export function changes(a: Profile, b: Profile) {
  const list: Change[] = [];
  for (const key of Object.keys(a) as (keyof Profile)[]) {
    const left = a[key],
      right = b[key];
    if (Array.isArray(left) && Array.isArray(right)) {
      left.forEach((value, i) => {
        if (value !== right[i])
          list.push({ field: key + "." + i, before: value, after: right[i] });
      });
    } else if (!Array.isArray(left) && !Array.isArray(right) && left !== right)
      list.push({ field: key, before: left, after: right });
  }
  return list;
}
export function undo(profile: Profile, edits: Change[], later: Set<string>) {
  const result = structuredClone(profile);
  const conflicts: string[] = [];
  for (const { field, before, after } of edits) {
    const [key, index] = field.split(".");
    const target = index === undefined ? result : result[key as keyof Profile];
    const slot = index ?? key;
    if (
      !target ||
      typeof target !== "object" ||
      !Object.hasOwn(target, slot) ||
      Reflect.get(target, slot) !== after ||
      later.has(field)
    )
      conflicts.push(field);
    else Reflect.set(target, slot, before);
  }
  return { profile: profileSchema.parse(result), conflicts };
}
export function label(field: string) {
  const [name, n] = field.split(".");
  if (name === "income") return months[Number(n)] + " income";
  if (name === "checklist") return "Checklist item " + (Number(n) + 1);
  return (
    (
      {
        supportYears: "Support years",
        example: "Sample status",
        reserve: "Premium reserve",
        premium: "Monthly premium",
      } as Record<string, string>
    )[field] ?? name[0].toUpperCase() + name.slice(1)
  );
}
export function health(p: Profile) {
  const a = analyse(p);
  return {
    funded: a.fundedMonths,
    shortfall: a.totalShortfall,
    gap: a.gap,
    first: a.rows.find((r) => r.shortfall)?.month ?? null,
  };
}

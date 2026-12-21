import { createContext, useContext } from "react";
import { months, type DipPeriod } from "../domain";

export const IncomePeriod = createContext<{
  period: DipPeriod;
  change: (p: DipPeriod) => void;
} | null>(null);
export function useIncomePeriod() {
  const state = useContext(IncomePeriod);
  if (!state) throw new Error("Missing household scenario");
  return state;
}
export function PeriodPicker() {
  const {
    period: { start, end },
    change,
  } = useIncomePeriod();
  return (
    <div className="period-picker">
      {(["From", "Through"] as const).map((label, i) => (
        <label key={label}>
          {label}
          <select
            aria-label={i ? "Income drop end" : "Income drop start"}
            value={i ? end : start}
            onChange={(e) => {
              const n = Number(e.target.value);
              change(
                i ? { start, end: n } : { start: n, end: Math.max(n, end) },
              );
            }}
          >
            {months.map((m, index) => (
              <option key={m} value={index} disabled={!!i && index < start}>
                {m}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

import { ArrowRight, ArrowLeft, CalendarCheck } from "lucide-react";
import type { analyse } from "../domain";
import { rupees } from "../format";

export function Adjustment({
  option,
  prepared,
  toggle,
  calendar,
}: {
  option: ReturnType<typeof analyse>;
  prepared: boolean;
  toggle: () => void;
  calendar: () => void;
}) {
  const changes = option.rows.filter((r) => r.extra > 0);
  if (!changes.length) return null;
  return (
    <section className="adjustment card">
      <div className="adjust-copy">
        <span className="eyebrow">
          <CalendarCheck size={18} /> Before the income drop
        </span>
        <h3>
          {prepared
            ? "Earlier savings included"
            : option.totalShortfall
              ? "Reduce the gap"
              : "Close the gap"}
          {prepared ? " · " : " with "}
          {rupees(option.extra)}
          {prepared ? "" : " in earlier savings"}
        </h3>
        <p>
          The revised savings stay within 20% of income after expenses.{" "}
          {option.totalShortfall
            ? rupees(option.totalShortfall) + " would still be unfunded."
            : "They cover all 12 premiums in this scenario."}
        </p>
        <div className="change-list">
          {changes.map((r) => (
            <span key={r.month}>
              <b>{r.month}</b> {rupees(r.planned)} <ArrowRight size={15} />{" "}
              <b>{rupees(r.contribution)}</b> <small>+{rupees(r.extra)}</small>
            </span>
          ))}
        </div>
      </div>
      <div className="adjust-action">
        <button
          aria-pressed={prepared}
          onClick={toggle}
          className={"button " + (prepared ? "secondary" : "primary")}
        >
          {prepared ? (
            <>
              <ArrowLeft size={17} />
              Show original plan
            </>
          ) : (
            <>
              Preview adjusted plan <ArrowRight size={17} />
            </>
          )}
        </button>
        {prepared ? (
          <button className="text-link" onClick={calendar}>
            View adjusted calendar <ArrowRight size={16} />
          </button>
        ) : (
          <small>Your saved forecast stays unchanged.</small>
        )}
      </div>
    </section>
  );
}

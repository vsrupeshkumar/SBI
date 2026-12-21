import { useIncomePeriod, PeriodPicker } from "./IncomePeriod";
import { periodLabel } from "../domain";
import {
  ArrowRight,
  Pencil,
  ChevronRight,
  Sunrise,
  ShieldCheck,
  Wallet,
  CalendarDays,
  ListChecks,
} from "lucide-react";
import { analyse, type Profile } from "../domain";
import { rupees, compact } from "../format";
import { FamilyCard } from "./FamilyCard";
import { CashFlow } from "./CashFlow";

export function Overview({
  tracker,
  recorded,
  profile,
  onEdit,
  onNavigate,
  onMonth,
  onStress,
  n,
  setN,
}: {
  profile: Profile;
  tracker: React.ReactNode;
  recorded?: ReturnType<typeof import("../tracker").project>;
  onEdit: () => void;
  onNavigate: (page: "planner" | "family" | "payday") => void;
  onMonth: (i: number) => void;
  onStress: (n: number) => void;
  n: number;
  setN: (n: number) => void;
}) {
  const plan = analyse(profile);
  const gap = plan.totalShortfall;
  const stats = [
    {
      label: "Life cover",
      icon: ShieldCheck,
      value: compact(profile.cover),
      page: "family" as const,
    },
    {
      label: "Monthly premium",
      icon: CalendarDays,
      value: rupees(profile.premium),
      page: "planner" as const,
    },
    {
      label: "Premium reserve",
      icon: Wallet,
      value: rupees(profile.reserve),
      page: "planner" as const,
    },
    {
      label: "Family checklist",
      icon: ListChecks,
      value: (
        <>
          {plan.ready} <small>of 5 done</small>
        </>
      ),
      page: "family" as const,
    },
  ];
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="greeting">
            <Sunrise size={25} /> <span>Namaste, {profile.name} family</span>
          </div>
          <h1>
            {recorded?.unpaid ? (
              <>
                Review{" "}
                <em className="short">{compact(recorded.unpaid)} unpaid.</em>
              </>
            ) : recorded?.shortfall ? (
              <>
                Projected gap{" "}
                <em className="short">{compact(recorded.shortfall)}.</em>
              </>
            ) : !profile.premium ? (
              <>
                Set your monthly
                <br />
                <em>premium.</em>
              </>
            ) : !recorded && gap ? (
              <>
                Your plan is
                <br />
                <em className="short">{compact(gap)} short.</em>
              </>
            ) : (
              <>
                Your premiums
                <br />
                are <em>on track.</em>
              </>
            )}
          </h1>
          <p>
            {recorded ? (
              <>
                Your latest recorded reserve is{" "}
                <b>{rupees(recorded.reserve)}</b>.{" "}
                {recorded.unpaid
                  ? "Confirm payment status with your insurer."
                  : "Your tracker recalculates the remaining deposits."}
              </>
            ) : !profile.premium ? (
              "Enter your premium to see how much to set aside."
            ) : gap ? (
              <>
                Your forecast covers <b>{plan.fundedMonths} of 12</b> monthly
                premiums.
              </>
            ) : (
              <>
                Your monthly forecast covers <b>all 12 premiums</b> of{" "}
                {rupees(profile.premium)}.
              </>
            )}
          </p>
          {recorded && profile.premium > 0 && (
            <small>Baseline monthly forecast</small>
          )}
          {profile.premium > 0 && (
            <div className="year-strip" aria-label="Monthly premium forecast">
              {plan.rows.map((r, i) => (
                <button
                  key={r.month}
                  aria-label={"View " + r.month + " savings in calendar"}
                  className={r.shortfall ? "missing" : ""}
                  onClick={() => onMonth(i)}
                  title={
                    r.month +
                    " · " +
                    (r.shortfall
                      ? rupees(r.shortfall) + " short"
                      : "Set aside " + rupees(r.contribution))
                  }
                >
                  <span />
                  {r.month}
                </button>
              ))}
            </div>
          )}
          <div className="hero-actions">
            {recorded ? (
              <a className="button primary" href="#track">
                Review tracker <ArrowRight size={18} />
              </a>
            ) : (
              <button
                className="button primary"
                onClick={profile.premium ? () => onNavigate("planner") : onEdit}
              >
                {!profile.premium
                  ? "Set premium"
                  : gap
                    ? "Review gaps"
                    : "View premium plan"}
                <ArrowRight size={18} />
              </button>
            )}
            <button className="text-link" onClick={onEdit}>
              <Pencil size={16} />
              Edit household
            </button>
          </div>
        </div>
        <FamilyCard profile={profile} plan={plan} />
      </section>
      <section className="stats card" aria-label="Plan summary">
        {stats.map((s, i) => (
          <button
            key={s.label}
            onClick={() => (i === 2 ? onMonth(0) : onNavigate(s.page))}
          >
            <span className={"metric-icon icon-" + i}>
              <s.icon size={25} />
            </span>
            <span className="stat">
              <span>{s.label}</span>
              <strong>{s.value}</strong>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </section>
      {tracker}
      <a className="job-launch" href="#switch">
        <ShieldCheck size={19} /> Changing jobs? Check what happens to your life
        cover <ArrowRight size={16} />
      </a>
      {profile.premium > 0 && (
        <button className="timing-entry" onClick={() => onNavigate("payday")}>
          <CalendarDays size={19} />
          <span>Your forecast assumes savings arrive before each premium.</span>
          <strong>
            Check payday against due date <ArrowRight size={16} />
          </strong>
        </button>
      )}
      <div className="lower">
        <CashFlow profile={profile} shock={n} />
        <Stress profile={profile} n={n} setN={setN} open={onStress} />
      </div>
    </>
  );
}
function Stress({
  profile,
  open,
  n,
  setN,
}: {
  profile: Profile;
  open: (n: number) => void;
  n: number;
  setN: (n: number) => void;
}) {
  const { period } = useIncomePeriod();
  const result = analyse(profile, n, false, period);
  const option = analyse(profile, n, true, period);
  const changes = option.rows.filter((r) => r.extra);
  const first = result.rows.find((r) => r.shortfall);
  return (
    <section className="card stress">
      <div className="weather" aria-hidden="true">
        <div className="sun" />
        <div className="cloud" />
        <div className="rain">
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} style={{ animationDelay: -i * 0.42 + "s" }} />
          ))}
        </div>
      </div>
      <div className="eyebrow">Income scenario</div>
      <h2>
        What if your
        <br />
        income dips?
      </h2>
      <PeriodPicker />
      <label htmlFor="dip">
        {periodLabel(period, true)}{" "}
        <strong>
          {n ? "−" : ""}
          {n}%
        </strong>
      </label>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        aria-label="Preview income reduction"
        id="dip"
        onKeyDown={(event) => {
          // Preserve five-point keyboard adjustments while accepting precise shared values.
          const direction = ["ArrowUp", "ArrowRight"].includes(event.key)
            ? 1
            : ["ArrowDown", "ArrowLeft"].includes(event.key)
              ? -1
              : 0;
          if (direction) {
            event.preventDefault();
            setN(Math.max(0, Math.min(100, n + direction * 5)));
          }
        }}
        value={n}
        onChange={(e) => setN(Number(e.target.value))}
        style={{ "--amount": n + "%" } as React.CSSProperties}
      />
      <div className="forecast-result" aria-live="polite">
        <strong>
          {!profile.premium
            ? "No premium entered"
            : first
              ? rupees(result.totalShortfall) +
                " short " +
                (result.fundedMonths === 11
                  ? "in " + first.month
                  : "over " + (12 - result.fundedMonths) + " months")
              : "All 12 premiums covered"}
        </strong>
        <p>
          {!profile.premium
            ? "Add a monthly premium to test your plan."
            : !first
              ? "Your reserve ends the year at " +
                rupees(result.closingReserve) +
                "."
              : option.extra
                ? "Set aside " +
                  rupees(option.extra) +
                  " more " +
                  (changes.length === 1
                    ? "in " + changes[0].month
                    : "by " + changes.at(-1)!.month) +
                  (option.totalShortfall
                    ? " to reduce the gap."
                    : " to cover it.")
                : "The gap exceeds your available savings capacity."}
        </p>
      </div>
      <button className="text-link" onClick={() => open(n)}>
        Explore scenario <ArrowRight size={17} />
      </button>
    </section>
  );
}

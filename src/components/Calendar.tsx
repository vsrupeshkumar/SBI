import { useIncomePeriod } from "./IncomePeriod";
import { periodLabel } from "../domain";
import { useRef, useState, useEffect } from "react";
import {
  ArrowRight,
  Bell,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  X,
} from "lucide-react";
import { type Profile } from "../domain";
import { type Plan, reminderFile } from "../reminders";
import { rupees, compact } from "../format";

const names = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export function SavingsCalendar({
  plan,
  profile,
  shock,
  month,
  select,
  planner,
  baseline,
  edit,
}: {
  plan: Plan;
  profile: Profile;
  shock: number;
  month: number;
  select: (i: number) => void;
  planner: () => void;
  baseline: () => void;
  edit: () => void;
}) {
  const [show, setShow] = useState(false);
  const { period } = useIncomePeriod();
  const current = plan.rows[month];
  const peak = Math.max(1, ...plan.rows.map((r) => r.contribution));
  const opening = month ? plan.rows[month - 1].reserve : profile.reserve;
  if (!profile.premium)
    return (
      <section className="card">
        <h2>Add your premium first</h2>
        <p>Enter your monthly premium to see a savings calendar.</p>
        <button onClick={edit} className="button primary">
          Set premium
        </button>
      </section>
    );
  return (
    <>
      <div className="calendar-tools">
        <div>
          <span className="eyebrow">
            {shock
              ? shock +
                "% dip in " +
                periodLabel(period) +
                " · " +
                (plan.extra ? "Adjusted savings" : "Original savings")
              : "Baseline forecast · January to December"}
          </span>
          <h2>{plan.fundedMonths} of 12 premiums funded</h2>
        </div>
        <div>
          {shock > 0 && (
            <button className="text-link" onClick={baseline}>
              Reset to baseline
            </button>
          )}
          <button className="button primary" onClick={() => setShow(true)}>
            <CalendarPlus size={18} /> Add reminders
          </button>
        </div>
      </div>
      <div className="calendar-layout">
        <section className="month-grid" aria-label="Monthly savings targets">
          {plan.rows.map((r, i) => (
            <button
              className={"month-cell" + (r.shortfall ? " missing" : "")}
              key={r.month}
              aria-pressed={month === i}
              aria-label={
                names[i] +
                ", save " +
                rupees(r.contribution) +
                (r.shortfall ? ", gap " + rupees(r.shortfall) : ", funded")
              }
              onClick={() => select(i)}
              onKeyDown={(e) => {
                if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
                e.preventDefault();
                const next = (12 + i + (e.key === "ArrowRight" ? 1 : -1)) % 12;
                select(next);
                e.currentTarget.parentElement
                  ?.querySelectorAll("button")
                  [next].focus();
              }}
            >
              <span>
                <span>{names[i]}</span>
                <abbr>{r.month}</abbr>
                {r.shortfall ? <Info size={16} /> : <Check size={15} />}
              </span>
              <strong>{compact(r.contribution)}</strong>
              <small>
                {r.shortfall
                  ? rupees(r.shortfall) + " short"
                  : r.extra
                    ? "Includes +" + rupees(r.extra)
                    : r.contribution
                      ? "Set aside"
                      : "Use reserve"}
              </small>
              <i>
                <i style={{ width: (100 * r.contribution) / peak + "%" }} />
              </i>
            </button>
          ))}
        </section>
        <section className="month-inspector" aria-live="polite">
          <div className="section-title">
            <h2>{names[month]}</h2>
            <div>
              <button
                aria-label="Previous month"
                onClick={() => select((month + 11) % 12)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                aria-label="Next month"
                onClick={() => select((month + 1) % 12)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="target">
            <span>Savings target</span>
            <strong>{rupees(current.contribution)}</strong>
            <p>
              {current.shortfall
                ? rupees(current.shortfall) +
                  " left to fund. Review the shortfall in your planner."
                : current.extra
                  ? rupees(current.extra) +
                    " extra to prepare for the income drop."
                  : current.contribution === profile.premium
                    ? "This month’s savings cover the premium in full."
                    : current.contribution > profile.premium
                      ? rupees(current.contribution - profile.premium) +
                        " goes into your reserve after this premium."
                      : "Use " +
                        rupees(profile.premium - current.contribution) +
                        " from your reserve for this premium."}
            </p>
          </div>
          <dl>
            {[
              ["Forecast income", rupees(current.income)],
              ["Opening reserve", rupees(opening)],
              ["Set aside", "+ " + rupees(current.contribution)],
              ["Premium due", "− " + rupees(profile.premium)],
              ...(current.shortfall
                ? [["Unfunded amount", rupees(current.shortfall)]]
                : []),
              ["Closing reserve", rupees(current.reserve)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <button className="text-link" onClick={planner}>
            Review in planner <ArrowRight size={17} />
          </button>
        </section>
      </div>
      <div className="year-totals card">
        {[
          ["Annual premium", plan.annualPremium],
          ["Total set aside", plan.contributed],
          ["Year-end reserve", plan.closingReserve],
          ["Funding gap", plan.totalShortfall],
        ].map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <strong>{rupees(Number(v))}</strong>
          </div>
        ))}
      </div>
      {show && <Reminders plan={plan} close={() => setShow(false)} />}
    </>
  );
}
function Reminders({ plan, close }: { plan: Plan; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(
    currentYear + (new Date().getMonth() > 0 ? 1 : 0),
  );
  const [day, setDay] = useState(1);
  const [include, setInclude] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  function save() {
    const url = URL.createObjectURL(
      new Blob([reminderFile(plan, year, day, include)], {
        type: "text/calendar;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "saath-reminders-" + year + ".ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    setDone(true);
  }
  return (
    <dialog
      className="export-dialog reminder-dialog"
      ref={dialog}
      onCancel={close}
      aria-labelledby="reminder-title"
    >
      <div className="section-title">
        <h2 id="reminder-title">Monthly reminders</h2>
        <button className="icon-button" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <p>
        Choose a day to review your savings each month. Confirm your actual
        payment dates with your insurer.
      </p>
      <div className="reminder-fields">
        <label>
          Plan year
          <select
            value={year}
            onChange={(e) => {
              setYear(+e.target.value);
              setDone(false);
            }}
          >
            {[currentYear, currentYear + 1, currentYear + 2].map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <label>
          Day of month
          <select
            value={day}
            onChange={(e) => {
              setDay(+e.target.value);
              setDone(false);
            }}
          >
            {Array.from({ length: 28 }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="reminder-info">
        <Bell size={21} />
        <div>
          <b>
            12 reviews · {day} Jan – {day} Dec {year}
          </b>
          <small>
            Import the file into your calendar to enable alerts. Your calendar
            settings control notifications.
          </small>
        </div>
      </div>
      <label className="privacy">
        <input
          type="checkbox"
          checked={include}
          onChange={(e) => {
            setInclude(e.target.checked);
            setDone(false);
          }}
        />{" "}
        Include savings targets and shortfalls
      </label>
      <p>
        {include
          ? "Anyone with access to your calendar may see these amounts."
          : "Names and financial details stay out of the calendar."}
      </p>
      <button onClick={save} className="button primary">
        <Download size={17} />
        Download calendar (.ics)
      </button>
      {done && (
        <p role="status">
          File ready. Open it in your calendar app to import the 12 reminders.
        </p>
      )}
    </dialog>
  );
}

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Download,
  RotateCcw,
} from "lucide-react";
import { months, type Profile } from "../domain";
import { rupees } from "../format";
import {
  defaultPaydays,
  paydayCheck,
  paydayCsv,
  type PaydaySettings,
} from "../payday";
import "./payday.css";

const days = Array.from({ length: 31 }, (_, i) => i + 1);
const ord = (n: number) =>
  n +
  (n === 1 || n === 21 || n === 31
    ? "st"
    : n === 2 || n === 22
      ? "nd"
      : n === 3 || n === 23
        ? "rd"
        : "th");
const date = (iso: string) =>
  Number(iso.slice(-2)) + " " + months[Number(iso.slice(5, 7)) - 1];
const duration = (n: number | null) =>
  n === null
    ? "Full year in reserve"
    : n < 0
      ? "Short even on time"
      : n === 1
        ? "1 day"
        : n + " days";
const signed = (n: number) =>
  n < 0 ? "−" + rupees(-n) : n > 0 ? "+" + rupees(n) : "₹0";

function DateTile({ iso }: { iso: string }) {
  return (
    <div className="date-tile" aria-hidden="true">
      <span>{months[Number(iso.slice(5, 7)) - 1]}</span>
      <strong>{Number(iso.slice(-2))}</strong>
      <i />
      <i />
    </div>
  );
}

function DaySelect({
  label,
  value,
  change,
}: {
  label: string;
  value: number;
  change: (day: number) => void;
}) {
  return (
    <label>
      {label}
      <select
        value={value}
        onChange={(event) => change(Number(event.target.value))}
      >
        {days.map((day) => (
          <option value={day} key={day}>
            {ord(day)}
          </option>
        ))}
      </select>
    </label>
  );
}

type CheckResult = ReturnType<typeof paydayCheck>;

function DeadlineSummary({ result }: { result: CheckResult }) {
  const { rows, firstGap, reserve, beforeDays, afterDays, extra } = result;
  const issue = firstGap >= 0 ? rows[firstGap] : null;
  const focus =
    issue ??
    rows.reduce((a, b) => (a.originalMargin <= b.originalMargin ? a : b));
  const events = [
    { key: "Expected pay", iso: focus.expected },
    { key: "Premium due", iso: focus.date },
    { key: "Latest pay", iso: focus.latest },
  ].sort((a, b) => a.iso.localeCompare(b.iso));
  return (
    <section
      className="timing-result"
      aria-label="Current plan"
      aria-live="polite"
    >
      <div className="timing-intro">
        <div>
          <div className="eyebrow">
            {issue
              ? "First gap · " + date(focus.date)
              : "Closest deadline · " + date(focus.date)}
          </div>
          <h2>
            {issue ? (
              <>
                {rupees(-issue.originalMargin)} <em>short</em>
              </>
            ) : (
              <>
                All 12 <em>funded</em>
              </>
            )}
          </h2>
        </div>
        <DateTile iso={focus.date} />
      </div>
      <p>
        By {date(focus.date)}, your {rupees(reserve)} reserve and{" "}
        {rupees(focus.originalCleared)} in cleared savings give you{" "}
        <b>{rupees(reserve + focus.originalCleared)}</b> against{" "}
        {rupees(focus.due)} in premiums due so far.
      </p>
      <div className="timing-track" aria-label="Pay and premium dates">
        {events.map((event) => (
          <div
            key={event.key}
            className={event.key === "Premium due" ? "timing-due" : ""}
          >
            <b>
              {date(event.iso)}
              {event.iso.slice(0, 4) !== focus.date.slice(0, 4)
                ? " ’" + event.iso.slice(2, 4)
                : ""}
            </b>
            <i />
            <span>{event.key}</span>
          </div>
        ))}
      </div>
      <div className="timing-buffer">
        <h3>
          <Clock3 size={17} /> Longest delay the plan can handle
        </h3>
        <div>
          <span>
            Current plan<strong>{duration(beforeDays)}</strong>
          </span>
          <ArrowRight size={20} />
          <span>
            Revised plan{extra > 0 ? " with top-up" : ""}
            <strong>{duration(afterDays)}</strong>
          </span>
        </div>
      </div>
    </section>
  );
}

function Changes({ result }: { result: CheckResult }) {
  const [all, setAll] = useState(false);
  const { extra, moved, rows, annual, unchangedExtra, bindingIndex } = result;
  const edits = rows.filter((r) => r.original !== r.revised);
  return (
    <section className="card timing-changes" aria-label="Revised savings">
      <div aria-live="polite">
        <span className="eyebrow">Revised plan</span>
        <h2>
          {extra ? (
            <>Add {rupees(extra)} to your opening reserve</>
          ) : moved ? (
            <>Save {rupees(moved)} earlier in the year</>
          ) : (
            <>Keep your savings schedule</>
          )}
        </h2>
        <p>
          {extra ? (
            <>
              Even at full capacity, savings before{" "}
              {date(rows[bindingIndex].date)} fall short.{" "}
              {moved > 0
                ? "Also move " + rupees(moved) + " to earlier months. "
                : ""}
            </>
          ) : (
            "No extra opening reserve needed. "
          )}
          Your annual savings stay at <b>{rupees(annual)}</b>.
        </p>
      </div>
      <div className="timing-list">
        <div className="timing-labels">
          <span>Pay month</span>
          <span>Current</span>
          <span>Revised</span>
          <span>Change</span>
        </div>
        {(all || !edits.length ? rows : edits).map((row) => {
          const change = row.revised - row.original;
          return (
            <div key={row.month}>
              <b>{row.month}</b>
              <span>{rupees(row.original)}</span>
              <strong>{rupees(row.revised)}</strong>
              <span
                className={
                  change > 0 ? "increase" : change < 0 ? "release" : ""
                }
              >
                {change ? signed(change) : "—"}
              </span>
            </div>
          );
        })}
      </div>
      {edits.length > 0 && edits.length < 12 && (
        <button
          className="text-link"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? "Show changes only" : "Show all 12 months"}{" "}
          <ChevronDown size={16} />
        </button>
      )}
      {moved > 0 && (
        <p className="keep-timing">
          To keep the original schedule, you would need{" "}
          <strong>{rupees(unchangedExtra)} more</strong> in your opening
          reserve.
        </p>
      )}
    </section>
  );
}

function Ledger({ result }: { result: CheckResult }) {
  const [index, select] = useState<number | null>(null);
  const { rows, firstGap, reserve, extra } = result;
  const chosen = index ?? Math.max(firstGap, 0);
  const row = rows[chosen];
  return (
    <section className="card timing-ledger" aria-labelledby="ledger-heading">
      <div className="section-title">
        <h2 id="ledger-heading">Cash at each deadline</h2>
        <div className="timing-key">
          <span>Current shortfall</span>
          <span>Enough by the due date</span>
        </div>
      </div>
      <div className="timing-months" aria-label="Current plan by deadline">
        {rows.map((r, i) => (
          <button
            key={r.date}
            className={r.originalMargin < 0 ? "short" : ""}
            aria-pressed={i === chosen}
            onClick={() => select(i)}
            aria-label={
              date(r.date) +
              ", " +
              (r.originalMargin < 0
                ? rupees(-r.originalMargin) + " short"
                : "funded")
            }
          >
            {r.month}
            <span>
              {r.originalMargin < 0 ? (
                rupees(-r.originalMargin)
              ) : (
                <Check size={17} />
              )}
            </span>
          </button>
        ))}
      </div>
      <div className="timing-inspector" aria-live="polite">
        <div>
          <h3>By {date(row.date)}</h3>
          <p>
            Only savings received before the due date count. Each column checks
            all premiums due since January.
          </p>
        </div>
        <div className="timing-math">
          <div>
            <span />
            <b>Current</b>
            <b>Revised</b>
          </div>
          <div>
            <span>Opening reserve</span>
            <span>{rupees(reserve)}</span>
            <span>{rupees(reserve + extra)}</span>
          </div>
          <div>
            <span>Cleared savings</span>
            <span>{rupees(row.originalCleared)}</span>
            <span>{rupees(row.revisedCleared)}</span>
          </div>
          <div>
            <span>Premiums due</span>
            <span>−{rupees(row.due)}</span>
            <span>−{rupees(row.due)}</span>
          </div>
          <div>
            <strong>Margin</strong>
            <strong className={row.originalMargin < 0 ? "release" : ""}>
              {signed(row.originalMargin)}
            </strong>
            <strong className="increase">{signed(row.revisedMargin)}</strong>
          </div>
        </div>
      </div>
      <p>
        A negative margin is the cumulative shortfall on that date. Gaps can
        overlap, so don’t add them together. Later income cannot undo a missed
        deadline.
      </p>
    </section>
  );
}

export function Payday({
  profile,
  settings,
  setSettings,
  back,
  edit,
}: {
  profile: Profile;
  settings: PaydaySettings;
  setSettings: (s: PaydaySettings) => void;
  back: () => void;
  edit: () => void;
}) {
  const { year, payday, dueDay, delay, overrides = {} } = settings;
  const result = paydayCheck(profile, settings);
  const count = Object.keys(overrides).length;
  const update = (changes: Partial<PaydaySettings>) =>
    setSettings({ ...settings, ...changes });
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([paydayCsv(result)], { type: "text/csv;charset=utf-8" }),
    );
    link.download = "saath-payday-" + year + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  return (
    <div className="payday">
      <button
        aria-label="Back to premium planner"
        className="text-link back-to-planner"
        onClick={back}
      >
        <ArrowLeft size={15} /> Premium planner
      </button>
      <div className="section-title timing-title">
        <div>
          <h1>Payday check</h1>
          <p>
            {profile.example ? "Sample · " : ""}
            {profile.name} family · {rupees(profile.premium)} monthly premium ·{" "}
            {rupees(profile.reserve)} in reserve
          </p>
        </div>
        <div>
          <button className="text-link" onClick={edit}>
            Edit household
          </button>
          {profile.premium > 0 && (
            <button className="button primary" onClick={download}>
              <Download size={16} /> Export check
            </button>
          )}
        </div>
      </div>
      {!profile.premium ? (
        <section className="card">
          <h2>Set a monthly premium first</h2>
          <p>
            Edit your household to check whether your income arrives in time.
          </p>
        </section>
      ) : (
        <>
          <section
            className="card timing-controls"
            aria-label="Timing assumptions"
          >
            <div className="timing-inputs">
              <label>
                Plan year
                <select
                  value={year}
                  onChange={(e) => update({ year: Number(e.target.value) })}
                >
                  {Array.from(
                    { length: 6 },
                    (_, i) => new Date().getFullYear() + i,
                  ).map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </label>
              <DaySelect
                label="Usual payday"
                value={payday}
                change={(payday) => update({ payday })}
              />
              <DaySelect
                label="Premium due"
                value={dueDay}
                change={(dueDay) => update({ dueDay })}
              />
              <div className="timing-range">
                <label htmlFor="pay-delay">
                  Pay may arrive up to <b>{duration(delay)} late</b>
                </label>
                <input
                  aria-label="Maximum pay delay"
                  id="pay-delay"
                  type="range"
                  min="0"
                  max="60"
                  value={delay}
                  aria-valuetext={duration(delay)}
                  onChange={(e) => update({ delay: +e.target.value })}
                  style={
                    {
                      "--amount": (delay / 60) * 100 + "%",
                    } as React.CSSProperties
                  }
                />
              </div>
            </div>
            <div className="timing-settings">
              <details>
                <summary>
                  <CalendarDays size={15} /> Adjust individual paydays
                  {count ? " (" + count + ")" : ""} <ChevronDown size={14} />
                </summary>
                <div className="timing-overrides">
                  {months.map((month, i) => (
                    <label key={month}>
                      {month}
                      <select
                        aria-label={month + " expected payday"}
                        value={overrides[i] ?? ""}
                        onChange={(e) => {
                          const next = { ...overrides };
                          if (e.target.value === "") delete next[i];
                          else next[i] = Number(e.target.value);
                          update({ overrides: next });
                        }}
                      >
                        <option value="">Usual</option>
                        {days.map((d) => (
                          <option value={d} key={d}>
                            {ord(d)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </details>
              <button
                className="text-link"
                onClick={() => setSettings(defaultPaydays())}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </section>
          <p className="timing-rule">
            This preview uses your saved income forecast. Savings must arrive
            before the debit date, even if payday falls on the same day.
          </p>
          <div className="timing-pair">
            <DeadlineSummary result={result} />
            <Changes result={result} />
          </div>
          <Ledger result={result} />
          <details className="timing-method">
            <summary>How this check works</summary>
            <p>
              This preview starts in January and uses your saved income forecast
              without any monsoon reduction. Each month has one payday. Days
              beyond a month’s length roll back to its last day. A same-day
              credit may arrive after an automatic debit, so only earlier dates
              count. We test every payday at the maximum delay. Any earlier
              arrival can only help.
            </p>
            <p>
              Each month’s saving is capped at 20% of income left after
              expenses. Saath first finds the smallest extra opening reserve,
              then the smallest amount to shift earlier while keeping your
              annual savings total fixed. The delay limit assumes you follow the
              displayed schedule, including any top-up. Your household and
              calendar stay unchanged. Export this check to keep a copy.
            </p>
            <p>
              This checks premium funding only. It does not model other cash
              needs during a pay delay, verify policy status, include grace
              periods or move money. Confirm your dates with the insurer.
            </p>
          </details>
        </>
      )}
    </div>
  );
}

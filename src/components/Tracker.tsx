import { trackerReminders } from "../reminders";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  Download,
  ChevronLeft,
  Check,
  CalendarDays,
  AlertCircle,
} from "lucide-react";
import { months, type Profile } from "../domain";
import { rupees } from "../format";
import {
  advance,
  catchUp,
  todayParts,
  project,
  trackingCsv,
  type Action,
  type Book,
} from "../tracker";
import { normalizeDigits } from "../guide";
import "./tracker.css";

type Client = (
  path: string,
  options?: RequestInit,
) => Promise<{ book: Book; householdRevision: number }>;
type Props = { profile: Profile; revision: number; request: Client };
export function useBook(
  request: Client,
  year: number,
  revision: number,
  enabled = true,
) {
  const [value, set] = useState<{
    year: number;
    revision: number;
    book: Book;
  }>();
  const [error, fail] = useState("");
  useEffect(() => {
    if (!enabled) {
      set(undefined);
      return;
    }
    let live = true;
    fail("");
    request("/api/tracker?year=" + year)
      .then((data) => {
        if (!live) return;
        if (data.householdRevision !== revision)
          throw Error("Your household changed in another tab.");
        set({ year, revision, book: data.book });
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [request, year, revision, enabled]);
  return {
    book:
      value?.year === year && value.revision === revision
        ? value.book
        : undefined,
    store: (book: Book) => set({ year, revision, book }),
    error,
  };
}
export function TrackLink({
  profile,
  book,
}: {
  profile: Profile;
  book?: Book;
}) {
  const now = todayParts();

  const last = book?.entries.at(-1);
  const plan = book && last ? project(book, profile, 0) : null;
  return (
    <a className="track-link" href="#track">
      <BookOpenCheck size={22} />
      <span>
        <b>
          {plan
            ? "Premium tracker · " + now.year
            : "Track savings and payments"}
        </b>
        <small>
          {plan && last
            ? `Recorded through ${months[last.month]} · ${rupees(plan.reserve)} left` +
              (plan.unpaid ? " · " + rupees(plan.unpaid) + " unpaid" : "")
            : "Compare what you set aside with what you paid."}
        </small>
      </span>
      <ArrowRight size={18} />
    </a>
  );
}
export function Tracker({
  profile,
  revision,
  request,
  edit,
}: Props & { edit: () => void }) {
  const now = todayParts();
  const [year, setYear] = useState(now.year);
  const { book, error, store } = useBook(request, year, revision);
  const [drop, setDrop] = useState(0);
  return (
    <div className="tracker">
      <a className="text-link" href="#calendar">
        <ChevronLeft size={16} /> Savings calendar
      </a>
      <div className="tr-heading">
        <div>
          <span className="eyebrow">
            {profile.example ? "Sample ledger" : profile.name + " family"} ·{" "}
            {year}
          </span>
          <h1>Premium tracker</h1>
        </div>
        <select
          aria-label="Tracking year"
          value={year}
          onChange={(e) => {
            setYear(+e.target.value);
            setDrop(0);
          }}
        >
          {Array.from({ length: Math.min(11, now.year - 1999) }, (_, i) => (
            <option key={i}>{now.year - i}</option>
          ))}
        </select>
      </div>
      {error ? (
        <p role="alert">
          {error} <button onClick={() => location.reload()}>Reload</button>
        </p>
      ) : book ? (
        <Ledger
          key={year}
          {...{
            year,
            book,
            profile,
            request,
            revision,
            store,
            drop,
            setDrop,
            edit,
          }}
        />
      ) : (
        <p role="status">Loading records…</p>
      )}
    </div>
  );
}
function Ledger({
  year,
  book,
  store,
  profile,
  revision,
  request,
  drop,
  setDrop,
  edit,
}: Props & {
  year: number;
  book: Book;
  store: (book: Book) => void;
  drop: number;
  setDrop: (n: number) => void;
  edit: () => void;
}) {
  const now = todayParts();
  const lastAllowed = year === now.year ? now.month : 11;
  const [start, setStart] = useState(
    book.entries[0]?.month ??
      (profile.example || year < now.year ? 0 : lastAllowed),
  );
  const [focusMonth, focus] = useState<number>();
  const [selected, select] = useState<number>();
  const [saved, setSaved] = useState(""),
    [paid, setPaid] = useState(""),
    [opening, setOpening] = useState(String(book.opening));
  const [late, allocate] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const [removing, remove] = useState(false);
  const [requestId, renew] = useState(() => crypto.randomUUID());
  const editor = useRef<HTMLDivElement>(null);
  const first = book.entries[0]?.month ?? start;
  const actual = project(book, profile, first, drop);
  const month = selected ?? actual.next;
  const entry = book.entries.find((e) => e.month === month);
  const due = entry?.due ?? profile.premium;
  // Reserve credit already assigned by later records when correcting a past payment.
  const bills = actual.rows
    .filter((r) => r.actual && r.month < month)
    .map((r) => ({
      month: r.month,
      left:
        r.gap +
        (entry?.settlements?.find((p) => p.month === r.month)?.amount ?? 0),
    }))
    .filter((b) => b.left > 0);
  const settlements = bills
    .filter((b) => Number(late[b.month]) > 0)
    .map((b) => ({ month: b.month, amount: Number(late[b.month]) }));
  const canRecord = month <= lastAllowed && (due > 0 || !!book.entries.length);
  const empty = !book.entries.length;
  const openingMonth = month === first;
  const suggested =
    empty && /^\d{1,9}$/.test(opening) && Number(opening) <= 100000000
      ? project({ ...book, opening: Number(opening) }, profile, first, drop)
          .rows[0].saved
      : actual.rows.find((r) => r.month === month)?.saved;
  function reset() {
    allocate({});
    setSaved("");
    setPaid("");
    setOpening(String(book.opening));
    select(undefined);
    remove(false);
    fail("");
    notify("");
  }
  function inspect(index: number) {
    const item = book.entries.find((e) => e.month === index);
    reset();
    select(index);
    allocate(
      Object.fromEntries(
        (item?.settlements ?? []).map((p) => [p.month, String(p.amount)]),
      ),
    );
    setSaved(item ? String(item.saved) : "");
    setPaid(item ? String(item.paid) : "");
    editor.current?.scrollIntoView({ block: "nearest" });
    editor.current?.focus({ preventScroll: true });
  }
  const valid = (text: string) =>
    /^\d{1,9}$/.test(text) && Number(text) <= 100000000;
  let action: Action | undefined,
    problem = "";
  let preview: Book | undefined;
  if (
    removing ||
    (canRecord &&
      (Object.values(late).some(Boolean) ||
        saved !== "" ||
        paid !== "" ||
        (empty && opening !== String(book.opening))))
  ) {
    if (
      !removing &&
      ![
        saved,
        paid,
        ...Object.values(late).filter(Boolean),
        ...(openingMonth ? [opening] : []),
      ].every(valid)
    )
      problem = "Enter whole rupees from 0 to 10,00,00,000 in every field.";
    else {
      action = {
        revision: book.revision,
        householdRevision: revision,
        year,
        requestId,
        change: removing
          ? { kind: "remove", month }
          : {
              kind: "record",
              month,
              saved: Number(saved),
              paid: Number(paid),
              settlements,
              ...(openingMonth ? { opening: Number(opening) } : {}),
            },
      };
      try {
        preview = advance(book, action, profile);
      } catch (e) {
        problem = (e as Error).message;
      }
    }
  }
  const plan = preview ? project(preview, profile, first, drop) : actual;
  const recovery = plan.unpaid ? catchUp(plan, profile, drop) : null;
  const movement =
    preview && !removing ? plan.rows.find((r) => r.month === month) : undefined;
  const inspectRow =
    plan.rows.find((r) => r.month === focusMonth) ??
    plan.rows.find((r) => !r.actual) ??
    plan.rows.at(-1)!;
  const next = plan.rows.find((r) => !r.actual);
  const last = book.entries.at(-1);
  async function save() {
    if (!action || !preview || busy) return;
    setBusy(true);
    fail("");
    try {
      const result = await request("/api/tracker", {
        method: "POST",
        body: JSON.stringify(action),
      });
      if (result.householdRevision !== revision)
        throw Error("Household changed. Reload to continue.");
      store(result.book);
      reset();
      setOpening(String(result.book.opening));
      if (!result.book.entries.length) setStart(month);
      notify(
        months[month] +
          (removing
            ? " entry removed"
            : entry
              ? " entry corrected"
              : " entry saved"),
      );
      renew(crypto.randomUUID());
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const [day, setDay] = useState(1);
  const [include, setInclude] = useState(false);
  const reminders = trackerReminders(actual, year, day, include);
  function downloadCalendar() {
    if (!reminders.count || preview) return;
    const url = URL.createObjectURL(
      new Blob([reminders.file], { type: "text/calendar;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "Saath-review-" + year + ".ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([trackingCsv(actual, year, drop)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const el = document.createElement("a");
    el.href = url;
    el.download = "Saath-tracker-" + year + ".csv";
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function money(title: string, value: string, set: (v: string) => void) {
    return (
      <label>
        {title}
        <span className="tr-money">
          ₹
          <input
            inputMode="numeric"
            placeholder="0"
            value={value}
            onChange={(e) => {
              set(normalizeDigits(e.target.value));
              fail("");
              notify("");
            }}
            onFocus={(e) => e.target.select()}
          />
        </span>
      </label>
    );
  }
  return (
    <>
      <section className="tr-summary">
        <div>
          <small>
            {preview ? "Preview · " : ""}
            {empty && !preview ? "Starting reserve" : "Reserve after entries"}
          </small>
          <strong>{rupees(plan.reserve)}</strong>
          <span>
            {(preview ?? book).entries.length} of {12 - first} months recorded ·{" "}
            {months[first]}–Dec
          </span>
        </div>
        <div>
          <small>Premiums paid</small>
          <strong>{rupees(plan.paid)}</strong>
          <span>
            {plan.unpaid
              ? rupees(plan.unpaid) + " recorded unpaid"
              : plan.paid
                ? "All recorded dues covered"
                : "No payments recorded"}
          </span>
        </div>
        <div>
          <small>
            {next ? "Set aside in " + nextMonth(next.month) : "Year complete"}
          </small>
          <strong>{next ? rupees(next.saved) : <Check size={25} />}</strong>
          <span>
            {plan.shortfall
              ? rupees(plan.shortfall) + " forecast gap"
              : next
                ? "Projected to cover unrecorded months"
                : "No months left to project"}
          </span>
        </div>
      </section>
      {recovery && (
        <div className="tr-warning">
          <AlertCircle size={18} />
          <div>
            <b>{rupees(plan.unpaid)} still unpaid</b> ·{" "}
            {plan.rows
              .filter((r) => r.actual && r.gap)
              .map((r) => months[r.month] + " " + rupees(r.gap))
              .join(" · ")}
            <small>
              Check policy status with your insurer. Record any late payment in
              the month you paid it.
            </small>
            <details>
              <summary>What if I clear all unpaid premiums?</summary>
              <div className="tr-impact">
                <span>
                  Extra cash needed<b>{rupees(recovery.extra)}</b>
                </span>
                <span>
                  Reserve left<b>{rupees(recovery.remaining)}</b>
                </span>
                {next && (
                  <span>
                    {months[next.month]} deposit
                    <b>{rupees(recovery.deposit)}</b>
                  </span>
                )}
                {next && (
                  <span>
                    Projected gap<b>{rupees(recovery.shortfall)}</b>
                  </span>
                )}
              </div>
              <small>
                Estimate only. This uses the reserve first, then adds just
                enough cash to settle recorded dues.{" "}
                {next &&
                  "The remaining schedule assumes a " +
                    drop +
                    "% income reduction."}{" "}
                No payments or changes are saved.
              </small>
            </details>
          </div>
        </div>
      )}
      <div className="tr-columns">
        <div className="tr-entry card" ref={editor} tabIndex={-1}>
          <fieldset disabled={busy}>
            <span className="eyebrow">
              <CalendarDays size={15} />
              {entry ? "Correct entry" : "Monthly check-in"}
            </span>
            {empty ? (
              <label>
                First month to record
                <select
                  value={start}
                  onChange={(e) => {
                    reset();
                    setStart(+e.target.value);
                  }}
                >
                  {months.slice(0, lastAllowed + 1).map((m, i) => (
                    <option key={m} value={i}>
                      {nextMonth(i)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <h2>
                {month === 12
                  ? "All months recorded"
                  : nextMonth(month) + " " + year}
              </h2>
            )}
            {canRecord ? (
              <>
                <p>
                  Premium due <b>{rupees(due)}</b>. Include any cash added to
                  pay this premium in your deposit.
                </p>
                {openingMonth &&
                  !removing &&
                  money("Reserve before this month", opening, setOpening)}
                {!removing && (
                  <>
                    {money("Actually set aside", saved, setSaved)}
                    {money("Premium paid from reserve", paid, setPaid)}
                    {bills.length > 0 && (
                      <div className="tr-late">
                        <b>Payments for earlier months</b>
                        <small>
                          Exclude these amounts from the {nextMonth(month)}{" "}
                          premium field above. Leave blank if none.
                        </small>
                        {bills.map((b) => (
                          <div key={b.month}>
                            {money(
                              nextMonth(b.month) + " · up to " + rupees(b.left),
                              late[b.month] ?? "",
                              (value) =>
                                allocate({ ...late, [b.month]: value }),
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {!entry && suggested !== undefined && (
                      <button
                        className="text-link"
                        onClick={() => {
                          setSaved(String(suggested));
                          fail("");
                          notify("");
                        }}
                      >
                        Fill projected deposit · {rupees(suggested)}
                      </button>
                    )}
                    <button
                      className="text-link"
                      onClick={() => {
                        setPaid(String(due));
                        fail("");
                        notify("");
                      }}
                    >
                      Fill full premium · {rupees(due)}
                    </button>
                  </>
                )}
                {removing && (
                  <p>
                    Remove the {months[month]} record and recalculate the
                    forecast?
                  </p>
                )}
                {problem && (
                  <p className="tr-error" role="alert">
                    {problem}
                  </p>
                )}
                {preview && (
                  <p className="tr-preview" aria-live="polite">
                    {movement && (
                      <small>
                        {months[month]} paid{" "}
                        {rupees(movement.paid + movement.late)} ·{" "}
                        {rupees(movement.late)} for earlier months
                      </small>
                    )}
                    {(actual.unpaid > 0 || plan.unpaid > 0) && (
                      <small>
                        Unpaid {rupees(actual.unpaid)} → {rupees(plan.unpaid)}
                      </small>
                    )}
                    Reserve {rupees(actual.reserve)} → {rupees(plan.reserve)}.{" "}
                    {next ? "Next deposit " + rupees(next.saved) + "." : ""}{" "}
                    Preview only until saved.
                  </p>
                )}
                <button
                  className="button primary"
                  disabled={!preview}
                  onClick={save}
                >
                  {busy
                    ? "Saving…"
                    : removing
                      ? "Confirm removal"
                      : entry
                        ? "Save correction"
                        : "Record " + months[month]}
                </button>
                {entry && last?.month === month && !removing && (
                  <button className="text-link" onClick={() => remove(true)}>
                    Remove latest entry
                  </button>
                )}
                {(entry ||
                  Object.values(late).some(Boolean) ||
                  saved ||
                  paid ||
                  opening !== String(book.opening)) && (
                  <button className="text-link" onClick={reset}>
                    Cancel changes
                  </button>
                )}
              </>
            ) : !due && month < 12 ? (
              <button className="button primary" onClick={edit}>
                Set a monthly premium
              </button>
            ) : (
              <p>
                {month === 12
                  ? "Select a recorded month to review it."
                  : "Your records are up to date. The next check-in opens in " +
                    nextMonth(month) +
                    "."}
              </p>
            )}
            {error && (
              <p className="tr-error" role="alert">
                {error}{" "}
                <button onClick={() => location.reload()}>
                  Reload saved records
                </button>
              </p>
            )}
            {notice && (
              <p className="tr-preview" role="status">
                {notice}
              </p>
            )}
            <small>
              {profile.example
                ? "Sample records stay separate when you save a personal household. "
                : ""}
              Self-reported only. Saath cannot verify or initiate payments.
            </small>
          </fieldset>
        </div>
        <section className="tr-plan card">
          <div className="tr-title">
            <h2>Reserve timeline</h2>
            <button
              className="text-link"
              disabled={!!preview || busy}
              onClick={download}
            >
              <Download size={16} /> Download CSV
            </button>
          </div>
          <p>
            Choose a recorded month to correct it. Future months use your latest
            household figures.
          </p>
          {actual.next < 12 && (
            <label className="tr-shock">
              Future income reduction <b>{drop}%</b>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={drop}
                style={{ "--amount": drop + "%" } as React.CSSProperties}
                onChange={(e) => setDrop(+e.target.value)}
              />
            </label>
          )}
          <div
            className="tr-chart"
            aria-label="Closing reserve by month"
            style={{
              gridTemplateColumns:
                "repeat(" + plan.rows.length + ",minmax(0,1fr))",
            }}
          >
            {plan.rows.map((r) => (
              <button
                key={r.month}
                title={months[r.month] + " · " + rupees(r.balance)}
                aria-label={months[r.month] + " reserve " + rupees(r.balance)}
                aria-pressed={r.month === inspectRow.month}
                onClick={() => focus(r.month)}
              >
                <i
                  className={r.gap ? "warning" : r.actual ? "recorded" : ""}
                  style={{
                    height:
                      Math.max(
                        4,
                        (92 * r.balance) /
                          Math.max(1, ...plan.rows.map((i) => i.balance)),
                      ) + "px",
                  }}
                />
                <small>{months[r.month]}</small>
              </button>
            ))}
          </div>
          <div className="tr-readout" aria-live="polite">
            <b>
              {nextMonth(inspectRow.month)} ·{" "}
              {inspectRow.actual ? "Recorded" : "Projected"}
            </b>
            <span>{rupees(inspectRow.balance)} left</span>
            <small>
              Deposit {rupees(inspectRow.saved)} · Payment{" "}
              {rupees(inspectRow.paid + inspectRow.late)} · Gap{" "}
              {rupees(inspectRow.gap)}
              {inspectRow.received > 0 && (
                <> · {rupees(inspectRow.received)} paid later</>
              )}
              {inspectRow.settlements?.map((p) => (
                <span key={p.month}>
                  {" "}
                  · {rupees(p.amount)} for {months[p.month]}
                </span>
              ))}
            </small>
          </div>
          <div className="tr-key">
            <span>Recorded</span>
            <span>Projected</span>
            <span>Gap</span>
          </div>
          <p className="tr-insight">
            {plan.first !== undefined
              ? `First projected shortfall in ${nextMonth(plan.first)}. Adding ${rupees(plan.shortfall)} before the next due date would cover projected premiums only.`
              : next
                ? `The smallest monthly savings limit that covers the projected premiums is ${rupees(plan.limit)}.`
                : "Review your recorded payments below."}
          </p>
          {plan.rows.some((r) => r.late > 0) && (
            <section className="tr-receipts" aria-label="Late payment history">
              <h3>Late payments{preview ? " · Preview" : ""}</h3>
              {plan.rows.flatMap(
                (r) =>
                  r.settlements?.map((p) => (
                    <div key={r.month + "-" + p.month}>
                      <span>
                        {months[r.month]} payment <ArrowRight size={14} />{" "}
                        {months[p.month]} due
                      </span>
                      <b>{rupees(p.amount)}</b>
                    </div>
                  )) ?? [],
              )}
              <small>
                Paid includes all cash withdrawn that month. Gap shows what
                remains due after later payments.
              </small>
            </section>
          )}
          <div
            className="tr-table"
            tabIndex={0}
            role="region"
            aria-label="Monthly reserve ledger"
          >
            <table>
              <thead>
                <tr>
                  {["Month", "Deposit", "Due", "Paid", "Reserve", "Gap"].map(
                    (t) => (
                      <th key={t}>{t}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((r) => (
                  <tr key={r.month} className={r.actual ? "tr-actual" : ""}>
                    <th>
                      {book.entries.some((i) => i.month === r.month) ? (
                        <button
                          disabled={busy}
                          aria-label={"Edit " + months[r.month] + " entry"}
                          onClick={() => inspect(r.month)}
                        >
                          {months[r.month]}
                        </button>
                      ) : (
                        months[r.month]
                      )}
                      <small>
                        {preview && month === r.month
                          ? "Preview"
                          : r.actual
                            ? "Recorded"
                            : "Projected"}
                      </small>
                    </th>
                    {[r.saved, r.due, r.paid + r.late, r.balance, r.gap].map(
                      (n, i) => (
                        <td key={i} className={i === 4 && n ? "tr-error" : ""}>
                          {rupees(n)}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {actual.next < 12 && year === now.year && profile.premium > 0 && (
            <details className="tr-reminders">
              <summary>Reminders for unrecorded months</summary>
              <p>
                Choose a review day before the premium is due. Only dates from
                today through December are included. Re-export after changes to
                keep your calendar current.
              </p>
              <label>
                Day of month
                <select
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                >
                  {Array.from({ length: 28 }, (_, i) => (
                    <option value={i + 1} key={i}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={include}
                  onChange={(e) => setInclude(e.target.checked)}
                />
                Include projected amounts in my calendar
              </label>
              {reminders.count ? (
                <button
                  className="button secondary"
                  disabled={busy || !!preview}
                  onClick={downloadCalendar}
                >
                  Save {reminders.count}{" "}
                  {reminders.count === 1 ? "reminder" : "reminders"} (.ics)
                </button>
              ) : (
                <p>No upcoming dates for this day.</p>
              )}
            </details>
          )}
          <details>
            <summary>How the projection works</summary>
            <p>
              Each remaining month can use up to 20% of income left after
              expenses. We find the lowest monthly limit that pays as much as
              possible by every due date, then place deposits as late as
              possible. Savings arrive before payment. Unpaid amounts stay with
              the month they were due. Changes to your profile affect
              projections only. The income reduction is a temporary test.
            </p>
          </details>
        </section>
      </div>
    </>
  );
}
function nextMonth(i: number) {
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, i, 1)));
}

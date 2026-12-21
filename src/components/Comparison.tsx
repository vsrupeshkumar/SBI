import { useMemo, useState, useEffect, useRef } from "react";
import { ArrowRight, ChevronLeft, Download, Split } from "lucide-react";
import { months, periodLabel, type Profile } from "../domain";
import { rupees } from "../format";
import {
  experiment,
  scheduleCsv,
  comparisonCsv,
  shocks,
  type Shock,
} from "../comparison";
import "./comparison.css";

export function CompareLink() {
  return (
    <a className="ab-link" href="#compare">
      <Split size={22} />
      <span>
        <b>Compare two savings plans</b>
        <small>
          See when saving earlier helps across {shocks.length} income shocks.
        </small>
      </span>
      <ArrowRight size={19} />
    </a>
  );
}
function describe(s: Shock) {
  return periodLabel(s) + " · " + s.drop + "% drop";
}
const gapLabel = (delta: number) =>
  delta === 0
    ? "Same gap"
    : (delta > 0 ? "B" : "A") +
      " reduces the gap by " +
      rupees(Math.abs(delta));

export function Comparison({
  profile,
  edit,
}: {
  profile: Profile;
  edit: () => void;
}) {
  const lab = useMemo(() => experiment(profile), [profile]);
  const [shift, setShift] = useState(lab.best.percent);
  const run = useMemo(() => lab.compare(shift), [lab, shift]);
  const [selected, select] = useState<Shock>(() =>
    run.wins ? run.gain : run.losses ? run.risk : run.results[0],
  );
  const duration = selected.end - selected.start + 1;
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = grid.current;
    if (!container) return;
    const showSelection = () => {
      const cell = container.querySelector('[aria-pressed="true"]');
      if (!cell) return;
      const outer = container.getBoundingClientRect(),
        inner = cell.getBoundingClientRect();
      if (inner.left < outer.left + 55)
        container.scrollLeft += inner.left - outer.left - 55;
      else if (inner.right > outer.right - 4)
        container.scrollLeft += inner.right - outer.right + 4;
    };
    showSelection();
    const observer = new ResizeObserver(showSelection);
    observer.observe(container);
    return () => observer.disconnect();
  }, [selected]);
  const detail = run.inspect(selected);
  const count = run.results.length;
  const download = (monthly = false) => {
    const url = URL.createObjectURL(
      new Blob([monthly ? scheduleCsv(run, selected) : comparisonCsv(run)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      (monthly ? "Saath-schedule-" : "Saath-comparison-") + shift + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  return (
    <div className="ab">
      <a href="#overview" className="text-link">
        <ChevronLeft size={16} /> Overview
      </a>
      <div className="ab-head">
        <div>
          <span className="eyebrow">
            {profile.example ? "Sample household" : "Saved household"} ·
            January–December
          </span>
          <h1>Should you save earlier?</h1>
        </div>
        <button className="button secondary" onClick={edit}>
          Edit household
        </button>
      </div>
      {!profile.premium ? (
        <p>Set your monthly premium to compare plans.</p>
      ) : (
        <>
          <p>
            Test the same {rupees(lab.budget)} annual deposit target and{" "}
            {rupees(profile.reserve)} opening reserve across {count} income
            shocks. These counts describe simulated cases, not probabilities.
          </p>
          <section className="ab-panel">
            <div className="ab-control">
              <label htmlFor="ab-shift">
                B · Use spare capacity earlier <b>{shift}%</b>
              </label>
              <input
                id="ab-shift"
                style={{ "--amount": shift + "%" } as React.CSSProperties}
                type="range"
                min={0}
                max={100}
                step={5}
                value={shift}
                onChange={(e) => setShift(+e.target.value)}
              />
              <small>
                Move deposits from the end of the year into earlier months with
                room to save.
              </small>
              <button
                disabled={shift === lab.best.percent}
                onClick={() => setShift(lab.best.percent)}
              >
                Most cases fully funded · {lab.best.percent}%
              </button>
            </div>
            {[run.a, run.b].map((v, i) => (
              <div className="ab-score" key={i}>
                <b>{i ? "B · Earlier savings" : "A · Current plan"}</b>
                <strong>
                  {v.passes} <small>/ {count}</small>
                </strong>
                <small>cases with every premium funded</small>
                <progress max={count} value={v.passes} />
                <span>
                  Peak target <b>{rupees(v.peak)}</b>
                </span>
                <span>
                  Worst gap <b>{rupees(v.worst)}</b>
                </span>
              </div>
            ))}
          </section>
          <div className="ab-summary" aria-live="polite">
            <b>Lower total gap</b>
            <span>A in {run.losses}</span>
            <span>B in {run.wins}</span>
            <span>{run.ties} tied</span>
          </div>
          <section className="card ab-map">
            <div className="ab-head">
              <h2>Where the result changes</h2>
              <label>
                Drop duration{" "}
                <select
                  value={duration}
                  onChange={(e) => {
                    const length = +e.target.value;
                    const start = Math.min(selected.start, 12 - length);
                    select({
                      start,
                      end: start + length - 1,
                      drop: selected.drop,
                    });
                  }}
                >
                  {months.map((_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1} {i ? "months" : "month"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p>
              Choose a start month and income drop. Each cell shows which plan
              leaves less unpaid. A dash means equal gaps.
            </p>
            <div
              className="ab-grid"
              ref={grid}
              role="group"
              aria-label="Income drop by start month"
            >
              <div
                style={{
                  minWidth: 56 + (13 - duration) * 37 + "px",
                  gridTemplateColumns:
                    "48px repeat(" + (13 - duration) + ",minmax(32px,1fr))",
                }}
              >
                <b>Drop</b>
                {months.slice(0, 13 - duration).map((m) => (
                  <b key={m}>{m}</b>
                ))}
                {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map(
                  (drop) => (
                    <div className="ab-row" key={drop}>
                      <b>{drop}%</b>
                      {run.results
                        .filter(
                          (s) =>
                            s.end - s.start + 1 === duration && s.drop === drop,
                        )
                        .map((s) => (
                          <button
                            key={s.start}
                            className={
                              s.delta > 0 ? "ab-b" : s.delta < 0 ? "ab-a" : ""
                            }
                            title={describe(s) + " · " + gapLabel(s.delta)}
                            aria-label={describe(s) + " · " + gapLabel(s.delta)}
                            aria-pressed={
                              s.start === selected.start &&
                              s.drop === selected.drop
                            }
                            onClick={() => select(s)}
                          >
                            {s.delta > 0 ? "B" : s.delta < 0 ? "A" : "–"}
                          </button>
                        ))}
                    </div>
                  ),
                )}
              </div>
            </div>
            <div className="ab-jump">
              {run.wins > 0 && (
                <button onClick={() => select(run.gain)}>
                  Biggest benefit of B · {rupees(run.gain.delta)}
                </button>
              )}
              {run.losses > 0 && (
                <button onClick={() => select(run.risk)}>
                  Biggest risk of B · {rupees(-run.risk.delta)}
                </button>
              )}
              {!run.wins && !run.losses && (
                <b>Both plans leave the same gap in every case.</b>
              )}
            </div>
            <div className="ab-result" aria-live="polite">
              <div>
                <span className="eyebrow">{describe(selected)}</span>
                <h2>{gapLabel(detail.a.gap - detail.b.gap)}</h2>
              </div>
              {[detail.a, detail.b].map((r, i) => (
                <div key={i}>
                  <b>
                    {i ? "B" : "A"} · {rupees(r.gap)} unpaid
                  </b>
                  <small>
                    {r.first < 0
                      ? "All premiums funded"
                      : "First gap in " + months[r.first]}
                  </small>
                </div>
              ))}
            </div>
            <details>
              <summary>Monthly targets, deposits and gaps</summary>
              <div
                className="ab-scroll"
                tabIndex={0}
                role="region"
                aria-label="Monthly comparison"
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        "Month",
                        "Capacity",
                        "A target",
                        "B target",
                        "A saved",
                        "B saved",
                        "A gap",
                        "B gap",
                      ].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m, i) => (
                      <tr
                        key={m}
                        className={
                          i >= selected.start && i <= selected.end
                            ? "affected"
                            : ""
                        }
                      >
                        <th>{m}</th>
                        {[
                          detail.caps[i],
                          run.a.targets[i],
                          run.b.targets[i],
                          detail.a.rows[i].deposit,
                          detail.b.rows[i].deposit,
                          detail.a.rows[i].miss,
                          detail.b.rows[i].miss,
                        ].map((v, j) => (
                          <td key={j}>{rupees(v)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                className="button secondary"
                onClick={() => download(true)}
              >
                Download selected schedule
              </button>
            </details>
            <details>
              <summary>How this comparison works</summary>
              <p>
                Each plan is fixed before the drop. Deposits arrive before
                premiums and cannot exceed 20% of income after expenses. A
                missed deposit is never made up automatically. We test every
                continuous window with drops from 10% to 100% in ten-point
                steps. All cases count equally.
              </p>
              <p>
                We rank 21 shifts by fully funded cases, then lowest combined
                gap, smallest peak deposit and smallest shift. The same cases
                are used to rank and display results. This uses household
                forecasts only. Tracker entries and saved plans stay unchanged.
              </p>
            </details>
            <button className="button secondary" onClick={() => download()}>
              <Download size={16} />
              Download {count} cases
            </button>
          </section>
        </>
      )}
    </div>
  );
}

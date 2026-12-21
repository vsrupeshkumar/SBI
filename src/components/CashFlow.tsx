import { useIncomePeriod } from "./IncomePeriod";
import { periodLabel } from "../domain";
import { useState } from "react";
import { analyse, type Profile } from "../domain";
import { rupees } from "../format";

type Metric = "income" | "reserve";
function curve(points: number[]) {
  return points.reduce(
    (s, y, i) =>
      i === 0
        ? "M0 " + y
        : s +
          " C" +
          (i * 100 - 55) +
          " " +
          points[i - 1] +
          " " +
          (i * 100 - 45) +
          " " +
          y +
          " " +
          100 * i +
          " " +
          y,
    "",
  );
}
function label(n: number) {
  return n >= 1e7
    ? "₹" + n / 1e7 + "Cr"
    : n >= 1e5
      ? "₹" + n / 1e5 + "L"
      : n >= 1e3
        ? "₹" + n / 1000 + "k"
        : rupees(n);
}

export function CashFlow({
  profile,
  shock,
}: {
  profile: Profile;
  shock: number;
}) {
  const [metric, setMetric] = useState<Metric>("income");
  const { period } = useIncomePeriod();
  const [selected, setSelected] = useState(period.end);
  const { rows } = analyse(profile);
  const scenario = analyse(profile, shock, false, period).rows;
  const max = Math.max(3, ...rows.map((r) => r[metric]));
  const step = 10 ** Math.floor(Math.log10(max / 3));
  const ceiling = Math.ceil(max / 3 / step) * step * 3;
  const scale = (v: number) => 150 * (1 - v / ceiling);
  const y = rows.map((r) => scale(r[metric]));
  const dipped = scenario.map((r) => scale(r[metric]));
  const line = curve(y);
  const base = rows[selected],
    test = scenario[selected];
  return (
    <section className="card cashflow">
      <div className="section-title">
        <h2>Cash flow</h2>
        <div className="segmented" aria-label="Chart metric">
          {(["income", "reserve"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={metric === m}
              onClick={() => setMetric(m)}
            >
              {m === "income" ? "Income" : "Reserve"}
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        <span>Original forecast</span>
        <span>
          {shock ? shock + "% dip · " + periodLabel(period) : "No income dip"}
        </span>
      </div>
      <div className="plot">
        {[3, 2, 1, 0].map((n) => (
          <div
            className="guide"
            key={n}
            style={{ bottom: (n * 100) / 3 + "%" }}
          >
            <span>{label((ceiling * n) / 3)}</span>
          </div>
        ))}
        <svg
          key={metric}
          aria-hidden="true"
          viewBox="0 0 1100 150"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="area" x2="0" y2="1">
              <stop stopColor="#34aa93" stopOpacity=".34" />
              <stop offset="1" stopColor="#74ccb7" stopOpacity=".025" />
            </linearGradient>
          </defs>
          <path d={line + " L1100 150H0Z"} fill="url(#area)" />
          <path
            d={line}
            pathLength="1"
            fill="none"
            stroke="#12806f"
            strokeWidth="2.6"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
          {shock > 0 && (
            <path
              d={curve(dipped.slice(4, metric === "income" ? 9 : undefined))}
              transform="translate(400 0)"
              fill="none"
              stroke="#ce6b12"
              strokeWidth="2.4"
              strokeDasharray="5 5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {rows.map((r, i) => (
          <button
            key={r.month}
            aria-label={
              r.month +
              ": " +
              metric +
              " " +
              rupees(r[metric]) +
              ", scenario " +
              rupees(scenario[i][metric])
            }
            aria-pressed={selected === i}
            style={
              {
                left: (100 * i) / 11 + "%",
                "--y": y[i] / 1.5 + "%",
                "--low": dipped[i] / 1.5 + "%",
              } as React.CSSProperties
            }
            onClick={() => setSelected(i)}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") setSelected(i);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const next = (i + (e.key === "ArrowRight" ? 1 : 11)) % 12;
                setSelected(next);
                e.currentTarget.parentElement
                  ?.querySelectorAll("button")
                  [next].focus();
              }
            }}
          >
            <span>{r.month}</span>
            <i />
            {y[i] !== dipped[i] && <i className="dip-dot" />}
            {i === selected && <strong>{rupees(r[metric])}</strong>}
          </button>
        ))}
      </div>
      <div className="chart-foot" aria-live="polite">
        <b>{base.month}</b>
        <span>
          Forecast <b>{rupees(base[metric])}</b>
        </span>
        <span>
          Scenario <b>{rupees(test[metric])}</b>
        </span>
        <span>
          Difference{" "}
          <b>
            {base[metric] === test[metric]
              ? "₹0"
              : "−" + rupees(base[metric] - test[metric])}
          </b>
        </span>
      </div>
    </section>
  );
}

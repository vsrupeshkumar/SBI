import { useId, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { rupees } from "../format";
import type { JobPlans } from "../transition";

export function BalanceExplorer({
  data,
  t,
}: {
  data: JobPlans["before"];
  t: (en: string, hi: string) => string;
}) {
  const { ledger, horizon, funded } = data;
  const [picked, setPicked] = useState<number | null>(null);
  const index = Math.min(picked ?? funded, horizon - 1);
  const row = ledger[index];
  const id = useId().replace(/:/g, "");
  const values = ledger.map((r) => r.left);
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const x = (i: number) => (horizon === 1 ? 200 : (400 * i) / (horizon - 1));
  const y = (n: number) =>
    high === low ? 50 : 94 - (88 * (n - low)) / (high - low);
  const zero = y(0);
  const line =
    horizon === 1
      ? `0,${y(row.left)} 400,${y(row.left)}`
      : values.map((value, i) => x(i) + "," + y(value)).join(" ");
  const caption = t("Month", "महीना") + " " + (index + 1);
  const choose = (n: number) =>
    setPicked(Math.min(horizon - 1, Math.max(0, n)));
  return (
    <section
      className="balance-explorer"
      aria-label={t("Explore monthly balances", "मासिक शेष देखें")}
    >
      <div className="balance-heading">
        <span>
          {t("After bills", "खर्च के बाद")}{" "}
          <b className={row.left < 0 ? "negative" : ""}>{rupees(row.left)}</b>
        </span>
        <div>
          <button
            aria-label={t("Previous bill month", "पिछला महीना")}
            onClick={() => choose(index - 1)}
            disabled={index === 0}
          >
            <ChevronLeft size={16} />
          </button>
          <strong>{caption}</strong>
          <button
            aria-label={t("Next bill month", "अगला महीना")}
            disabled={index === horizon - 1}
            onClick={() => choose(index + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="balance-plot">
        <svg
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={id}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="0"
              y2="100"
            >
              <stop offset={zero / 100} stopColor="#6de3bc" />
              <stop offset={zero / 100} stopColor="#ffbd79" />
            </linearGradient>
          </defs>
          <path
            d={"M0 " + zero + "H400"}
            stroke="#ffffff7a"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
          <g fill={`url(#${id})`} stroke={`url(#${id})`}>
            <polygon
              points={`0,${zero} ${line} 400,${zero}`}
              stroke="none"
              fillOpacity=".16"
            />
            <polyline
              points={line}
              strokeWidth="2.5"
              strokeLinejoin="round"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          </g>
          <line
            x1={x(index)}
            x2={x(index)}
            y1="0"
            y2="100"
            stroke="#ffffff97"
            strokeDasharray="3 3"
          />
        </svg>
        <span
          style={{
            left: x(index) / 4 + "%",
            top: y(row.left) + "%",
            background: row.left < 0 ? "#ffbd79" : "#6de3bc",
          }}
        />
        <input
          type="range"
          min={1}
          max={horizon}
          value={index + 1}
          aria-label={t("Inspect bill month", "खर्च का महीना देखें")}
          aria-valuetext={caption + ", " + rupees(row.left)}
          onChange={(e) => choose(Number(e.target.value) - 1)}
        />
      </div>
      {horizon > 1 && (
        <div className="chart-axis" aria-hidden="true">
          <span>{t("Month 1", "महीना 1")}</span>
          <span>
            {t("Month ", "महीना ")}
            {horizon}
          </span>
        </div>
      )}
      <div className="balance-values" aria-live="polite">
        {[
          [t("Opening", "शुरुआत"), row.left + row.due - row.received],
          [t("Payout", "भुगतान"), row.received],
          [t("Bills", "खर्च"), row.due],
        ].map(([label, n]) => (
          <span key={label}>
            {label}
            <b>{rupees(Number(n))}</b>
          </span>
        ))}
      </div>
    </section>
  );
}

import { useState } from "react";
import {
  fundingTarget,
  type JobPlans,
  type SwitchValues,
  type Stage,
  type coverBreak,
} from "../transition";
import { rupees } from "../format";
import "./live-pitch.css";

type Props = {
  plans: JobPlans;
  base: JobPlans;
  range: ReturnType<typeof coverBreak>;
  labels: Record<Stage, string>;
  v: SwitchValues;
  t: (en: string, hi: string) => string;
  date: (s: string) => string;
  preview: number | null;
  setPreview: (n: number | null) => void;
  offline: boolean;
  sample: boolean;
  close: () => void;
  goal: number;
};
export function LivePitch({
  plans,
  base,
  range,
  labels,
  v,
  t,
  date,
  preview,
  setPreview,
  offline,
  sample,
  close,
  goal,
}: Props) {
  const [second, setSecond] = useState(false);
  const { horizon, needed } = plans.before;
  const months = Math.min(goal, horizon);
  const { rows, extra } = fundingTarget(plans, range, months);
  const limit = fundingTarget(base, range, months).extra;
  const shortest = Math.min(...rows.map((row) => plans[row.stage].funded));
  const cash = Number(v.savings) + (preview ?? 0);
  return (
    <dialog
      className="live-pitch"
      aria-label={t("Live presentation", "प्रस्तुति")}
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          setSecond(e.key === "ArrowRight");
        }
      }}
    >
      <div className="pitch-banner">
        <b>Saath / साथ</b>
        <span>
          {sample
            ? t("Illustrative example", "काल्पनिक उदाहरण")
            : t("Personal estimate", "निजी अनुमान")}{" "}
          · {second ? 2 : 1} / 2
        </span>
      </div>
      {!second ? (
        <article>
          <div>
            <h1>
              {t(
                "Does your life cover come with you?",
                "क्या नौकरी बदलने पर जीवन बीमा साथ रहेगा?",
              )}
            </h1>
            <p>
              {t(
                `The family needs ${rupees(needed)} over ${horizon} months.`,
                `परिवार को ${horizon} महीने में ${rupees(needed)} चाहिए।`,
              )}
            </p>
            <p>
              {t("Last covered day", "कवर का आखिरी दिन")} · {date(v.last)}
              <br />
              {t("First covered day", "कवर का पहला दिन")} · {date(v.first)}
            </p>
            <strong>
              {!range
                ? t("Confirm both dates with HR.", "दोनों तारीखें एचआर से जाँचें।")
                : range.days
                  ? t(
                      `${range.days} uncovered ${range.days === 1 ? "day" : "days"} between jobs`,
                      `दो नौकरियों के बीच ${range.days} दिन बिना कवर`,
                    )
                  : t(
                      "No break in workplace cover dates",
                      "कवर की तारीखों में अंतर नहीं",
                    )}
            </strong>
          </div>
          <img src="/first-job.webp" alt="" />
        </article>
      ) : (
        <article>
          <div aria-live="polite">
            <h2>
              {t(
                `The shortest runway is ${shortest} of ${horizon} months.`,
                `सबसे कठिन स्थिति में ${horizon} में से ${shortest} महीने के खर्च पूरे होंगे।`,
              )}
            </h2>
            <p>
              {preview === null
                ? t("Savings", "बचत")
                : t("Preview savings", "अनुमानित बचत")}{" "}
              · {rupees(cash)}
            </p>
            <strong>
              {extra === 0
                ? t(
                    `All scenarios cover the first ${months} months.`,
                    `हर स्थिति में पहले ${months} महीने का खर्च पूरा है।`,
                  )
                : t(
                    `${rupees(extra)} more to cover the first ${months} months in every scenario.`,
                    `हर स्थिति में पहले ${months} महीने के लिए ${rupees(extra)} और चाहिए।`,
                  )}
            </strong>
          </div>
          <div className="pitch-chart">
            {rows.map(({ stage }) => (
              <div key={stage}>
                <div>
                  {labels[stage]}{" "}
                  <b>
                    {plans[stage].funded} / {horizon}
                  </b>
                </div>
                <progress
                  max={horizon}
                  value={plans[stage].funded}
                  aria-label={labels[stage]}
                />
              </div>
            ))}
            {limit > 0 && (
              <label>
                {t("Try extra savings", "अतिरिक्त बचत आज़माएँ")} ·{" "}
                {rupees(preview ?? 0)}
                <input
                  type="range"
                  min={0}
                  max={limit}
                  value={preview ?? 0}
                  onChange={(e) => setPreview(Number(e.target.value) || null)}
                />
              </label>
            )}
          </div>
        </article>
      )}
      <p className="pitch-note">
        {t(
          `Eligible benefits assumed paid in full. Personal wait ${v.personalWait} months · Workplace wait ${v.workWait} months. Confirm terms with the insurer.`,
          `पात्र लाभ पूरा मिलने का अनुमान। निजी देरी ${v.personalWait} महीने · कंपनी की देरी ${v.workWait} महीने। शर्तें बीमा कंपनी से जाँचें।`,
        )}
      </p>
      <div className="pitch-controls">
        <button className="text-link" onClick={close}>
          {t("Open Saath", "साथ खोलें")}
        </button>
        {!offline && <a href="/#pilot">{t("Test the idea", "विचार जाँचें")}</a>}
        <button
          className="button secondary"
          disabled={!second}
          onClick={() => setSecond(false)}
        >
          {t("Back", "पीछे")}
        </button>
        <button
          className="button primary"
          disabled={second}
          onClick={() => setSecond(true)}
        >
          {t("Next", "आगे")}
        </button>
      </div>
    </dialog>
  );
}

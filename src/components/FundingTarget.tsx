import { ClaimStress } from "./ClaimStress";
import { stressModel } from "../stress";
import { useRef } from "react";
import { Download, ShieldCheck, ArrowRight, RotateCcw } from "lucide-react";
import {
  fundingTarget,
  type JobPlans,
  type Stage,
  type SwitchValues,
  type coverBreak,
} from "../transition";
import { rupees } from "../format";
import { SaveScenario } from "./SaveScenario";
import sheet from "./funding-target.css?inline";
import "./funding-target.css";

type Props = {
  applyDelays: (p: number, w: number) => void;
  stage: Stage;
  shell?: string;
  inspect: (s: Stage) => void;
  goal: number;
  setGoal: (n: number) => void;
  preview: number | null;
  setPreview: (b: number | null) => void;
  plans: JobPlans;
  base: JobPlans;
  range: ReturnType<typeof coverBreak>;
  labels: Record<Stage, string>;
  v: SwitchValues;
  hi: boolean;
  sample: boolean;
  t: (en: string, hi: string) => string;
  date: (iso: string) => string;
};

function saveCard(card: HTMLElement, hi: boolean) {
  // Only the React-rendered summary is included. No application state or scripts.
  const html = `<!doctype html><html lang="${hi ? "hi" : "en-IN"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Saath</title><style>${sheet}</style></head><body class="offline">${card.outerHTML}</body></html>`;
  const url = URL.createObjectURL(
    new Blob([html], { type: "text/html;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Saath-family-" + (hi ? "hi" : "en") + ".html";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function FundingTarget({
  applyDelays,
  inspect,
  stage,
  shell,
  plans,
  base,
  range,
  labels,
  v,
  hi,
  sample,
  t,
  date,
  goal,
  setGoal,
  preview,
  setPreview,
}: Props) {
  const card = useRef<HTMLElement>(null);
  const horizon = plans.before.horizon;
  const target = fundingTarget(plans, range, Math.min(goal, horizon));
  const { months, rows } = target;
  const extra = fundingTarget(base, range, months).extra;
  const added = preview ?? 0;
  const trying = preview !== null;
  const model = stressModel(v, plans, range, months, added);
  const cash = Number(v.savings);
  const count = (n: number) =>
    t(n + " month" + (n === 1 ? "" : "s"), n + " महीने");
  const period =
    range?.from && range.through
      ? date(range.from) + " – " + date(range.through)
      : range
        ? t("No uncovered days between jobs", "नौकरियों के बीच कोई खाली दिन नहीं")
        : t(
            "Confirm both dates. The no-cover row is hypothetical.",
            "दोनों तारीखें जाँचें। बिना कवर वाला अनुमान काल्पनिक है।",
          );
  const limiting = rows
    .filter((r) => r.extra === extra)
    .map((r) => labels[r.stage])
    .join(" · ");
  return (
    <section
      id="funding-summary"
      tabIndex={-1}
      className="job-target card"
      aria-labelledby="target-title"
    >
      <div className="target-head">
        <h2 id="target-title">
          <ShieldCheck aria-hidden="true" />
          {t(
            "Can the family pay every bill?",
            "क्या परिवार हर खर्च समय पर उठा पाएगा?",
          )}
        </h2>
        <label>
          {t("Expense target", "खर्च की अवधि")}
          <select
            value={months}
            onChange={(e) => {
              setGoal(Number(e.target.value));
              setPreview(null);
            }}
          >
            {Array.from({ length: horizon }, (_, i) => (
              <option key={i} value={i + 1}>
                {count(i + 1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="target-body">
        <div className="target-chart" aria-live="polite">
          <p>{t("Full months paid on time", "समय पर पूरे होने वाले महीने")}</p>
          {rows.map(({ stage, funded }) => {
            const n = funded;
            return (
              <button
                type="button"
                className="target-row"
                key={stage}
                onClick={() => inspect(stage)}
                aria-label={
                  t("Inspect ", "हिसाब देखें · ") +
                  labels[stage] +
                  " · " +
                  n +
                  " / " +
                  months
                }
              >
                <b>{labels[stage]}</b>
                <span className="target-track" aria-hidden="true">
                  <span
                    style={{
                      width: (n / months) * 100 + "%",
                      background: n === months ? "#08755e" : "#c06523",
                    }}
                  />
                </span>
                <strong>
                  {n} / {months}
                </strong>
              </button>
            );
          })}
          <small>
            {trying
              ? t(
                  "Preview active. The detailed results and family card include the extra cash.",
                  "अनुमान चालू है। नीचे के नतीजों और कार्ड में अतिरिक्त रकम शामिल है।",
                )
              : t(
                  "Choose a period to see the balance after each bill. Each row assumes death during that period.",
                  "हर अवधि में मृत्यु का समय अलग है। मासिक शेष देखने के लिए कोई पंक्ति चुनें।",
                )}
          </small>
        </div>
        <div className="target-fix">
          <span>
            {trying
              ? t("Savings in preview", "अनुमानित बचत")
              : t("Extra savings needed", "ज़रूरी अतिरिक्त बचत")}
          </span>
          <strong>{rupees(trying ? cash + added : extra)}</strong>
          <p>
            {extra
              ? trying
                ? added < extra
                  ? t(
                      `${rupees(extra - added)} more would meet the target in every row.`,
                      `हर स्थिति में लक्ष्य पूरा करने के लिए ${rupees(extra - added)} और चाहिए।`,
                    )
                  : t(
                      `Adding ${rupees(extra)} covers all ${months} months in every row.`,
                      `${rupees(extra)} और होने पर हर स्थिति में ${months} महीने के खर्च पूरे होंगे।`,
                    )
                : t(
                    `Largest shortfall · ${limiting}.`,
                    `सबसे बड़ी कमी · ${limiting}।`,
                  )
              : t(
                  "Every row meets the target with the amounts entered.",
                  "दर्ज रकम से हर स्थिति में लक्ष्य पूरा है।",
                )}
          </p>
          {trying && (
            <label>
              {t("Extra cash to try", "अतिरिक्त नकद राशि")} · {rupees(added)}
              <input
                type="range"
                min="0"
                max={extra}
                value={added}
                onChange={(e) => setPreview(Number(e.target.value))}
              />
            </label>
          )}
          {extra > 0 && (
            <button
              className="text-link"
              aria-pressed={trying}
              onClick={() => setPreview(trying ? null : extra)}
            >
              {trying ? (
                <>
                  <RotateCcw size={16} />
                  {t("Show original savings", "मूल बचत दिखाएँ")}
                </>
              ) : (
                <>
                  {t("Try the extra savings", "अतिरिक्त बचत आज़माएँ")}
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          )}
        </div>
      </div>
      <ClaimStress
        model={model}
        v={v}
        labels={labels}
        apply={applyDelays}
        t={t}
        trying={trying}
      />
      <details className="target-details">
        <summary>
          {t("Prepare an offline family card", "परिवार के लिए ऑफ़लाइन कार्ड बनाएँ")}
        </summary>
        <article className="family-sheet" ref={card}>
          <b>
            Saath / साथ ·{" "}
            {sample
              ? t("Illustrative example", "काल्पनिक उदाहरण")
              : t("Personal estimate", "निजी अनुमान")}
          </b>
          {trying && (
            <p>
              <strong>
                {t("Hypothetical savings preview", "बचत का काल्पनिक अनुमान")} · +
                {rupees(added)} = {rupees(cash + added)}
              </strong>
            </p>
          )}
          <h3>
            {t("Family action plan", "परिवार की कार्ययोजना")} · {count(months)}
          </h3>
          <p>
            {t("Work cover gap", "कंपनी कवर का अंतर")} · {period}
          </p>
          <p>
            {t("Starting savings", "शुरुआती बचत")} <strong>{rupees(cash)}</strong>{" "}
            ·{" "}
            {t(
              "Extra needed across scenarios",
              "सभी स्थितियों के लिए अतिरिक्त रकम",
            )}{" "}
            <strong>{rupees(target.extra)}</strong>
          </p>
          <p>
            {t("Cash needed until payouts arrive", "भुगतान आने तक ज़रूरी नकद")} ·{" "}
            {rupees(model.bridge)} ·{" "}
            {t("Still short after payouts", "भुगतान के बाद भी कमी")} ·{" "}
            {rupees(model.uncovered)}
          </p>
          <p>
            {t("Assumed waits after death", "मृत्यु के बाद अनुमानित देरी")} ·{" "}
            {t("Personal", "निजी")} {count(v.personalWait)} ·{" "}
            {t("Work", "कंपनी")} {count(v.workWait)}
          </p>
          <table>
            <thead>
              <tr>
                <th>{t("Period", "स्थिति")}</th>
                <th>{t("First missed bill", "पहली कमी")}</th>
                <th>{t("Extra needed", "अतिरिक्त रकम")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.stage}>
                  <td>{labels[r.stage]}</td>
                  <td>
                    {r.extra
                      ? t("Month " + (r.funded + 1), "महीना " + (r.funded + 1))
                      : t("None", "कोई नहीं")}
                  </td>
                  <td>{rupees(r.extra)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <details>
            <summary>{t("Bills in this target", "लक्ष्य में शामिल खर्च")}</summary>
            <ul>
              {[
                {
                  name: t("Home", "घर"),
                  amount: v.household,
                  start: 1,
                  months: v.householdMonths,
                },
                {
                  name: t("Education", "पढ़ाई"),
                  amount: v.study,
                  start: 1,
                  months: v.studyMonths,
                },
                ...v.bills,
              ].map(
                (bill, i) =>
                  Number(bill.amount) > 0 &&
                  bill.start <= months && (
                    <li key={i}>
                      {bill.name.trim() || t("Expense", "खर्च")} ·{" "}
                      {rupees(Number(bill.amount))} · {t("Months", "महीने")}{" "}
                      {bill.start}–
                      {Math.min(months, bill.start + bill.months - 1)}
                    </li>
                  ),
              )}
            </ul>
          </details>
          {rows.map(({ stage }) => (
            <details key={stage}>
              <summary>
                {labels[stage]} · {t("Monthly balance", "मासिक शेष")}
              </summary>
              <ol>
                {plans[stage].ledger.slice(0, months).map(({ left }, i) => (
                  <li key={i}>{rupees(left)}</li>
                ))}
              </ol>
            </details>
          ))}
          <h4>{t("Next steps", "अगले कदम")}</h4>
          <ol>
            <li>
              {!range
                ? t(
                    "Ask HR for any missing cover dates in writing before relying on this estimate.",
                    "इस अनुमान से पहले एचआर से छूटी हुई तारीखें लिखित में लें।",
                  )
                : range.days
                  ? t(
                      `Ask whether any continuation option covers ${period}.`,
                      `पूछें कि क्या ${period} के बीच कवर जारी रह सकता है।`,
                    )
                  : t(
                      "Confirm both dates and eligibility in writing, even though the dates meet or overlap.",
                      "तारीखें मिलने पर भी दोनों कंपनियों से पात्रता और तारीखों की लिखित पुष्टि लें।",
                    )}
            </li>
            {trying && added > 0 && (
              <li>
                {t(
                  `Confirm that the additional ${rupees(added)} in this preview is actually available.`,
                  `जाँचें कि अनुमान में जोड़े गए ${rupees(added)} वास्तव में उपलब्ध हैं।`,
                )}
              </li>
            )}
            {target.extra > 0 && (
              <li>
                {t(
                  `Identify where the family could access ${rupees(target.extra)} extra before bills fall due. Count this amount once.`,
                  `जाँचें कि खर्च से पहले परिवार को ${rupees(target.extra)} अतिरिक्त कहाँ से मिल सकते हैं। यह रकम केवल एक बार गिनें।`,
                )}
              </li>
            )}
            <li>
              {t(
                "Show your nominee where to find the policy and the insurer’s official claims contact.",
                "नामित व्यक्ति को पॉलिसी और बीमा कंपनी के आधिकारिक दावा संपर्क की जानकारी दें।",
              )}
            </li>
          </ol>
          <small>
            {t(
              "Assumes full eligible payouts. Verify policy terms. This illustration covers only entered bills.",
              "पात्र लाभ का पूरा भुगतान माना गया है। पॉलिसी की शर्तें जाँचें। केवल दर्ज खर्च शामिल हैं।",
            )}
          </small>
        </article>
        <p>
          {t(
            "The card is a printable summary. The editable copy includes this scenario’s dates, bills, cover, savings and preview. Both files contain private financial data.",
            "कार्ड प्रिंट कर सकते हैं। संपादन योग्य प्रति में इस स्थिति की तारीखें, खर्च, बीमा, बचत और अनुमान हैं। दोनों फ़ाइलें निजी रखें।",
          )}
        </p>
        <div className="scenario-files">
          <button
            className="button primary"
            onClick={() => card.current && saveCard(card.current, hi)}
          >
            <Download size={16} />
            {t("Download family card", "परिवार कार्ड डाउनलोड करें")}
          </button>
          <SaveScenario
            shell={shell}
            scenario={{ v, hi, sample, stage, goal, preview }}
          />
        </div>
      </details>
    </section>
  );
}

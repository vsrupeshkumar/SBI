import { useState } from "react";
import { Clock3, Download, ChevronDown } from "lucide-react";
import { rupees } from "../format";
import { delayTable, stressCsv, type stressModel } from "../stress";
import type { Stage, SwitchValues } from "../transition";
import "./claim-stress.css";

type Props = {
  model: ReturnType<typeof stressModel>;
  v: SwitchValues;
  labels: Record<Stage, string>;
  t: (en: string, hi: string) => string;
  apply: (p: number, w: number) => void;
  trying: boolean;
};

export function ClaimStress({ model, v, labels, t, apply, trying }: Props) {
  const [period, select] = useState<Stage>("before");
  const stage = model.stages.includes(period) ? period : "before";
  const [choice, choose] = useState<{ p: number; w: number }>();
  const pw = choice?.p ?? v.personalWait,
    ww = choice?.w ?? v.workWait;
  const p = model.personal ? pw : v.personalWait,
    w = model.work[stage] ? ww : v.workWait;
  const picked = model.evaluate(stage, p, w);
  const original = model.current.find((r) => r.stage === stage)!;
  const { rows, highest } = delayTable(model, stage);
  const [open, setOpen] = useState(false);
  const maxWait = Array.from({ length: 13 }, (_, i) => i)
    .filter((i) => model.evaluate(stage, i, i).extra === 0)
    .at(-1);
  const delta = picked.extra - original.extra;
  const personal = t("Personal delay", "निजी बीमा में देरी"),
    work = t("Workplace delay", "कंपनी बीमा में देरी");
  const caption = (a: number, b: number) =>
    personal + " " + a + " · " + work + " " + b;
  const pick = (a: number, b: number) =>
    choose({
      p: model.personal ? a : v.personalWait,
      w: model.work[stage] ? b : v.workWait,
    });
  function download() {
    const url = URL.createObjectURL(
      new Blob([stressCsv(model)], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "Saath-delays.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function selectWait(title: string, n: number, set: (value: number) => void) {
    return (
      <label>
        {title}
        <select value={n} onChange={(e) => set(Number(e.target.value))}>
          {Array.from({ length: 13 }, (_, i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const active = (value: number, axis: number, enabled: number) =>
    !enabled || Math.min(value, model.months) === axis;
  return (
    <details
      className="claim-stress"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <Clock3 size={19} />
        <span>
          {t("What if a claim takes longer?", "अगर दावे का भुगतान देर से हो तो?")}
        </span>
        <ChevronDown size={17} />
      </summary>
      {open && (
        <>
          <p>
            {t(
              "Choose a job period and test the number of monthly bills due before each payout. These are scenarios, not claim forecasts.",
              "नौकरी की अवधि चुनें और देखें कि भुगतान से पहले कितने मासिक खर्च आएँगे। ये संभावित स्थितियाँ हैं, भुगतान की भविष्यवाणी नहीं।",
            )}
          </p>
          <div className="cs-tabs">
            {model.stages.map((s) => (
              <button
                key={s}
                aria-pressed={stage === s}
                onClick={() => {
                  select(s);
                  choose(undefined);
                }}
              >
                {labels[s]}
              </button>
            ))}
          </div>
          <div className="cs-layout">
            <div>
              <div className="cs-select">
                {!!model.personal && selectWait(personal, p, (n) => pick(n, w))}
                {!!model.work[stage] && selectWait(work, w, (n) => pick(p, n))}
              </div>
              {!model.personal && !model.work[stage] ? (
                <p>
                  {t(
                    "No payout is included here. Only starting cash can pay these bills.",
                    "इस स्थिति में कोई बीमा भुगतान शामिल नहीं है। खर्च सिर्फ शुरुआती बचत से पूरे होंगे।",
                  )}
                </p>
              ) : (
                <>
                  <p>
                    {rows.length > 1 &&
                      t("Rows · personal delay. ", "पंक्तियाँ · निजी देरी। ")}
                    {rows[0].length > 1 &&
                      t("Columns · workplace delay. ", "स्तंभ · कंपनी की देरी। ")}
                    {t(
                      "Choose a square or use the arrow keys.",
                      "एक खाना चुनें या तीर वाली कुंजियाँ इस्तेमाल करें।",
                    )}
                  </p>
                  <div className="cs-scroll">
                    <div
                      className="cs-grid"
                      style={{
                        gridTemplateColumns:
                          "24px repeat(" +
                          rows[0].length +
                          ", minmax(28px,1fr))",
                        minWidth: 24 + rows[0].length * 32,
                      }}
                    >
                      <span />
                      {rows[0].map((cell) => (
                        <small key={cell.w}>
                          {model.work[stage] ? cell.w : "–"}
                        </small>
                      ))}
                      {rows.map((row) => (
                        <div className="cs-row" key={row[0].p}>
                          <small>{model.personal ? row[0].p : "–"}</small>
                          {row.map((c) => {
                            const selected =
                              active(p, c.p, model.personal) &&
                              active(w, c.w, model.work[stage]);
                            const tip =
                              caption(c.p, c.w) + " · " + rupees(c.extra);
                            return (
                              <button
                                key={c.w}
                                aria-label={tip}
                                title={tip}
                                aria-pressed={selected}
                                tabIndex={selected ? 0 : -1}
                                onKeyDown={(event) => {
                                  const { key } = event;
                                  if (
                                    ![
                                      "ArrowLeft",
                                      "ArrowRight",
                                      "ArrowUp",
                                      "ArrowDown",
                                    ].includes(key)
                                  )
                                    return;
                                  event.preventDefault();
                                  const nextP =
                                    c.p +
                                    Number(key === "ArrowDown") -
                                    Number(key === "ArrowUp");
                                  const nextW =
                                    c.w +
                                    Number(key === "ArrowRight") -
                                    Number(key === "ArrowLeft");
                                  if (!rows[nextP]?.[nextW]) return;
                                  pick(nextP, nextW);
                                  event.currentTarget
                                    .closest(".cs-grid")
                                    ?.querySelectorAll("button")
                                    [nextP * row.length + nextW]?.focus();
                                }}
                                onClick={() => pick(c.p, c.w)}
                                style={{
                                  background: !c.extra
                                    ? "#b4e4d3"
                                    : c.extra <= highest / 3
                                      ? "#ffe2ae"
                                      : c.extra <= (2 * highest) / 3
                                        ? "#ffb379"
                                        : "#d8754c",
                                }}
                              >
                                {selected ? "●" : !c.extra ? "✓" : ""}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="cs-key">
                    <span>✓ {t("Fully funded", "पूरा खर्च उपलब्ध")}</span>
                    <span>
                      {t("Largest gap", "सबसे बड़ी कमी")} · {rupees(highest)}
                    </span>
                  </div>
                  {model.months < 12 && (
                    <p>
                      {t(
                        `Delays of ${model.months} months or more share the last cell.`,
                        `${model.months} महीने या ज़्यादा की देरी अंतिम खाने में है।`,
                      )}
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="cs-result" aria-live="polite">
              <span>
                {labels[stage]} · {t("Extra cash", "अतिरिक्त नकद")}
              </span>
              <strong>{rupees(picked.extra)}</strong>
              <p>
                {delta === 0
                  ? t(
                      "Same cash need as your current settings.",
                      "मौजूदा अनुमान जितनी ही राशि चाहिए।",
                    )
                  : t(
                      `${rupees(Math.abs(delta))} ${delta > 0 ? "more" : "less"} than your current settings.`,
                      `मौजूदा अनुमान से ${rupees(Math.abs(delta))} ${delta > 0 ? "ज़्यादा" : "कम"}।`,
                    )}
              </p>
              {picked.first !== null && (
                <p>
                  {t(
                    `First missed bill in month ${picked.first}. Peak gap in month ${picked.peak}.`,
                    `पहली कमी महीने ${picked.first} में। सबसे बड़ी कमी महीने ${picked.peak} में।`,
                  )}
                </p>
              )}
              {picked.extra > 0 && (
                <div className="cs-split">
                  <span
                    style={{
                      width:
                        (picked.extra
                          ? (100 * picked.bridge) / picked.extra
                          : 0) + "%",
                    }}
                  />
                </div>
              )}
              <div>
                {t("Needed until payouts arrive", "भुगतान आने तक चाहिए")}{" "}
                <b>{rupees(picked.bridge)}</b>
              </div>
              <div>
                {t("Still short after payouts", "भुगतान के बाद भी कमी")}{" "}
                <b>{rupees(picked.uncovered)}</b>
              </div>
              {(model.personal > 0 || model.work[stage] > 0) && (
                <p className="cs-tolerance">
                  {maxWait === undefined
                    ? t(
                        "Even immediate payouts leave a gap.",
                        "तुरंत भुगतान पर भी कमी रहेगी।",
                      )
                    : maxWait === 12
                      ? t(
                          "All tested delays up to 12 months are covered.",
                          "12 महीने तक की सभी जाँची गई देरी में खर्च पूरे हैं।",
                        )
                      : maxWait === 0
                        ? t(
                            "At least one payout is needed before the first bill.",
                            "पहले खर्च से पूर्व कम से कम एक भुगतान चाहिए।",
                          )
                        : t(
                            `If all payouts arrive together, up to ${maxWait} monthly bills can come first.`,
                            `यदि सभी भुगतान साथ मिलें तो उनसे पहले ${maxWait} महीने तक के खर्च पूरे हो सकते हैं।`,
                          )}
                </p>
              )}
              {p !== v.personalWait || w !== v.workWait ? (
                <>
                  {trying && (
                    <p>
                      {t(
                        "Applying delays ends the extra savings preview.",
                        "देरी लागू करने पर अतिरिक्त बचत का अनुमान हटेगा।",
                      )}
                    </p>
                  )}
                  <button
                    className="button primary"
                    onClick={() => {
                      apply(p, w);
                      choose(undefined);
                    }}
                  >
                    {t(
                      "Use these delays in all periods",
                      "सभी अवधियों में यह देरी लागू करें",
                    )}
                  </button>
                  <button
                    className="text-link"
                    onClick={() => choose(undefined)}
                  >
                    {t("Reset test", "जाँच रीसेट करें")}
                  </button>
                </>
              ) : null}
            </div>
          </div>
          <button className="text-link" onClick={download}>
            <Download size={16} />
            {t(
              "Download all delay scenarios (CSV)",
              "सभी देरी के अनुमान डाउनलोड करें (CSV)",
            )}{" "}
            · {169 * model.stages.length}
          </button>
        </>
      )}
    </details>
  );
}

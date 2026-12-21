import { useIncomePeriod } from "./IncomePeriod";
import { useMemo, useState } from "react";
import { ArrowRight, Languages, Download, MessagesSquare } from "lucide-react";
import { answer, limitFor } from "../answers";
import { months, type Profile } from "../domain";
import { rupees } from "../format";
import { readLanguage } from "../guide";
import "./answers.css";

export function Answers({
  profile,
  drop,
  set,
  open,
  edit,
}: {
  profile: Profile;
  drop: number;
  set: (n: number) => void;
  open: (month: number) => void;
  edit: () => void;
}) {
  const { period, change } = useIncomePeriod();
  const [hi, language] = useState(() => readLanguage() === "hi");

  const [topic, ask] = useState(0);
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const names = hi
    ? [
        "जनवरी",
        "फ़रवरी",
        "मार्च",
        "अप्रैल",
        "मई",
        "जून",
        "जुलाई",
        "अगस्त",
        "सितंबर",
        "अक्टूबर",
        "नवंबर",
        "दिसंबर",
      ]
    : months;
  const limit = useMemo(() => limitFor(profile, period), [profile, period]);
  const r = answer(profile, period, drop);
  const { start, end } = period;
  const test = Math.max(0, limit + 1);
  const questions = [
    t("Will I miss a premium?", "क्या कोई प्रीमियम छूटेगा?"),
    t("How far can income fall?", "आय कितनी घट सकती है?"),
    t("How can I close the gap?", "कमी कैसे पूरी करूँ?"),
  ];
  const headline = [
    r.gap
      ? t(
          `First gap in ${names[r.first]} · ${rupees(r.rows[r.first].miss)}`,
          `${names[r.first]} में पहली कमी · ${rupees(r.rows[r.first].miss)}`,
        )
      : t("All 12 premiums are funded", "सभी 12 प्रीमियम के लिए पैसे हैं"),
    limit < 0
      ? t("A gap exists even at 0%", "0% पर भी कमी है")
      : t(`Up to a ${limit}% drop`, `${limit}% तक की गिरावट`),
    !r.gap
      ? t("No extra deposit needed", "अतिरिक्त जमा की ज़रूरत नहीं")
      : r.external
        ? t(
            `${rupees(r.external)} needed beyond savings capacity`,
            `बचत क्षमता से अलग ${rupees(r.external)} चाहिए`,
          )
        : t(
            `Add ${rupees(r.extra)} to planned deposits`,
            `तय जमा में ${rupees(r.extra)} और जोड़ें`,
          ),
  ];
  const labels = [
    t("Month", "महीना"),
    t("Deposit", "जमा"),
    t("Gap", "कमी"),
    t("Extra savings", "अतिरिक्त बचत"),
    t("Outside cash", "अन्य धन"),
    t("Revised reserve", "नया शेष"),
  ];
  const lines = r.rows.map(
    (row, i) =>
      [
        names[i],
        row.deposit,
        row.miss,
        row.extra,
        row.external,
        row.balance,
      ] as const,
  );
  function download() {
    const rows = [
      [
        ...labels,
        t("Income drop (%)", "आय में गिरावट (%)"),
        t("Opening reserve", "शुरुआती शेष"),
        t("Premium", "प्रीमियम"),
      ],
      ...lines.map((row, i) => [
        ...row,
        i >= start && i <= end ? drop : 0,
        i === 0 ? profile.reserve : "",
        profile.premium,
      ]),
    ];
    const link = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob(["\ufeff" + rows.map((row) => row.join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    link.href = url;
    link.download =
      "Saath-" + months[start] + "-" + months[end] + "-" + drop + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return (
    <section
      className="answers"
      lang={hi ? "hi" : "en"}
      aria-labelledby="answers-heading"
    >
      <div className="ans-top">
        <h2 id="answers-heading">
          <MessagesSquare size={22} />
          {t("Ask about your plan", "अपनी योजना समझें")}
        </h2>
        <button className="text-link" onClick={() => language(!hi)}>
          <Languages size={16} />
          {t("हिन्दी", "English")}
        </button>
      </div>
      {!profile.premium ? (
        <button className="button secondary" onClick={edit}>
          {t("Set a premium to begin", "पहले प्रीमियम दर्ज करें")}
        </button>
      ) : (
        <>
          <div className="ans-questions">
            {questions.map((q, i) => (
              <button key={i} aria-pressed={topic === i} onClick={() => ask(i)}>
                {q}
              </button>
            ))}
          </div>
          <div className="ans-body">
            <div className="ans-controls">
              <div>
                {[t("From", "शुरू"), t("Through", "अंत")].map((label, i) => (
                  <label key={i}>
                    {label}
                    <select
                      value={i ? end : start}
                      onChange={(e) => {
                        const n = +e.target.value;
                        change(
                          i
                            ? { start, end: n }
                            : { start: n, end: Math.max(n, end) },
                        );
                      }}
                    >
                      {names.map((m, j) => (
                        <option
                          key={j}
                          value={j}
                          disabled={i === 1 && j < start}
                        >
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label>
                <span>
                  {t("Income reduction", "आय में गिरावट")} <b>{drop}%</b>
                </span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={drop}
                  style={{ "--amount": drop + "%" } as React.CSSProperties}
                  onChange={(e) => set(+e.target.value)}
                />
              </label>
              <small>
                {t("Opening reserve", "शुरुआती शेष")} {rupees(profile.reserve)} ·{" "}
                {t("Monthly premium", "मासिक प्रीमियम")}{" "}
                {rupees(profile.premium)}
              </small>
            </div>
            <div className="ans-output">
              <div aria-live="polite">
                <span className="eyebrow">
                  {profile.example
                    ? t("Sample forecast", "उदाहरण")
                    : t("Household forecast", "परिवार का अनुमान")}{" "}
                  · {names[start]}–{names[end]}
                </span>
                <h3>{headline[topic]}</h3>
                <p>
                  {topic === 1
                    ? limit === 100
                      ? t(
                          "Every premium stays funded even with zero income in these months.",
                          "इन महीनों में आय शून्य होने पर भी सभी प्रीमियम के लिए पैसे हैं।",
                        )
                      : t(
                          `At ${test}% the original schedule falls short. This limit uses whole percentages and only checks premiums.`,
                          `${test}% पर मूल योजना में कमी आती है। यह सीमा पूरे प्रतिशत में सिर्फ़ प्रीमियम के लिए है।`,
                        )
                    : topic === 0
                      ? t(
                          `At a ${drop}% drop, the annual gap is ${rupees(r.gap)} across ${r.rows.filter((row) => row.miss).length} of 12 months.`,
                          `${drop}% गिरावट पर 12 में से ${r.rows.filter((row) => row.miss).length} महीनों में कुल ${rupees(r.gap)} की कमी है।`,
                        )
                      : r.gap
                        ? t(
                            `Unused capacity covers ${rupees(r.extra)} of ${rupees(r.gap)}.`,
                            `कुल ${rupees(r.gap)} में से ${rupees(r.extra)} की कमी अतिरिक्त बचत से पूरी हो सकती है।`,
                          ) +
                          (r.external
                            ? t(
                                " Other funds are first needed in ",
                                " पहली बार अन्य धन इस महीने चाहिए — ",
                              ) +
                              names[r.firstExternal] +
                              "."
                            : "")
                        : t(
                            "The original schedule covers every premium at this drop.",
                            "इस गिरावट पर मूल योजना से सभी प्रीमियम पूरे हैं।",
                          )}
                </p>
              </div>
              {topic === 1 && limit < 100 && (
                <button
                  className="text-link"
                  onClick={() => {
                    set(test);
                    ask(0);
                  }}
                >
                  {t("Show the first failing case", "पहली कमी देखें")} · {test}%{" "}
                  <ArrowRight size={16} />
                </button>
              )}
              {topic === 0 && r.gap > 0 && (
                <button className="text-link" onClick={() => ask(2)}>
                  {t("Show the deposit plan", "जमा योजना देखें")}{" "}
                  <ArrowRight size={16} />
                </button>
              )}
              {topic === 2 &&
                r.rows.map((row, i) =>
                  row.extra || row.external ? (
                    <div className="ans-action" key={i}>
                      <b>{names[i]}</b>{" "}
                      <span>
                        {row.extra > 0 &&
                          t("Save extra ", "अतिरिक्त बचत ") + rupees(row.extra)}
                        {row.extra > 0 && row.external > 0 && " + "}
                        {row.external > 0 &&
                          t("Other funds ", "अन्य धन ") + rupees(row.external)}
                      </span>
                    </div>
                  ) : null,
                )}
            </div>
          </div>
          <details>
            <summary>
              {t("Check the monthly calculation", "मासिक गणना देखें")} · {drop}%
            </summary>
            <p>
              {t(
                "Deposits arrive before premiums. Extra savings use at most the unused part of 20% of income after expenses, as late as possible before each gap. Outside cash is a required amount, not assumed savings. The revised reserve includes both additions.",
                "प्रीमियम से पहले जमा होती है। खर्च के बाद बची आय के 20% में से जो हिस्सा इस्तेमाल नहीं हुआ, उसी से ज़रूरत तक अतिरिक्त बचत होती है। अन्य धन की व्यवस्था अलग से करनी होगी। नए शेष में दोनों राशियाँ शामिल हैं।",
              )}
            </p>
            <div className="ans-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    {labels.map((l) => (
                      <th key={l}>{l}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.map(([m, ...values]) => (
                    <tr key={m}>
                      <th>{m}</th>
                      {values.map((v, i) => (
                        <td key={i}>{rupees(v)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="text-link" onClick={download}>
              <Download size={16} />
              {t("Download calculation", "गणना डाउनलोड करें")} (CSV)
            </button>
          </details>
          <div className="ans-bottom">
            <small>
              {t(
                "January–December forecast only. Recorded payments are separate.",
                "जनवरी–दिसंबर का अनुमान। दर्ज भुगतान अलग हैं।",
              )}
            </small>
            <button
              className="text-link"
              onClick={() => open(r.first < 0 ? start : r.first)}
            >
              {t("Original schedule in calendar", "कैलेंडर में मूल योजना")} · {drop}%{" "}
              <ArrowRight size={16} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}

import { useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  Copy,
  GraduationCap,
  House,
  Languages,
  LockKeyhole,
  MessageCircle,
  PencilLine,
  RotateCcw,
  X,
} from "lucide-react";
import {
  calendarDay,
  coverBreak,
  compareJobs,
  firstJobExample,
  ownValues,
  moneyValue,
  checkNextDebit,
  type SwitchValues,
} from "../transition";
import { rupees } from "../format";
import "./job-switch.css";

type Phrase = (en: string, hi: string) => string;
function Money({
  name,
  value,
  set,
  t,
}: {
  name: string;
  value: string;
  set: (n: string) => void;
  t: Phrase;
}) {
  const [touched, mark] = useState(false);
  const valid = (!touched && value === "") || moneyValue(value) !== null;
  return (
    <label className="job-money">
      <span>{name}</span>
      <span>
        <b aria-hidden="true">₹</b>
        <input
          type="text"
          inputMode="numeric"
          value={value}
          aria-label={name}
          aria-invalid={!valid}
          onFocus={(e) => {
            mark(true);
            e.target.select();
          }}
          onChange={(e) => set(e.target.value)}
        />
      </span>
      {!valid && (
        <small>
          {t("Use 1–9 digits, no commas.", "बिना कॉमा के 1–9 अंक लिखें।")}
        </small>
      )}
    </label>
  );
}

function NextDebit({ t }: { t: Phrase }) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const [v, set] = useState({
    cash: "",
    essentials: "",
    surplus: "0",
    premium: "",
    pay: "",
    due: "",
  });
  const result = checkNextDebit({ ...v, today });
  const hasValues = Object.values(v).every((x) => x !== "");
  return (
    <details className="job-tools debit-check">
      <summary>
        <CalendarDays size={21} />
        {t(
          "Personal premium due soon? Check the next debit",
          "अपनी पॉलिसी का प्रीमियम जल्द देना है? अगली कटौती जाँचें",
        )}
        <ChevronDown size={18} />
      </summary>
      <p>
        {t(
          "Use the cash you have today. Keep rent, food and other essentials aside first. Enter 0 for any unconfirmed extra money.",
          "आज की उपलब्ध रकम भरें। पहले किराया, राशन और ज़रूरी खर्च अलग रखें। अनिश्चित आमदनी के लिए 0 भरें।",
        )}
      </p>
      <div className="job-fields">
        {(
          [
            ["premium", t("Premium due", "प्रीमियम")],
            ["cash", t("Cash available today", "आज उपलब्ध रकम")],
            [
              "essentials",
              t("Cash to protect for essentials", "ज़रूरी खर्च के लिए रकम"),
            ],
            ["surplus", t("Extra usable from next pay", "अगले वेतन से बची रकम")],
          ] as const
        ).map(([key, name]) => (
          <Money
            key={key}
            t={t}
            name={name}
            value={v[key]}
            set={(n) => set({ ...v, [key]: n })}
          />
        ))}
        <label>
          {t("Premium debit date", "प्रीमियम कटने की तारीख")}
          <input
            type="date"
            value={v.due}
            onChange={(e) => set({ ...v, due: e.target.value })}
          />
        </label>
        <label>
          {t("Next payday", "अगला वेतन कब आएगा")}
          <input
            type="date"
            value={v.pay}
            onChange={(e) => set({ ...v, pay: e.target.value })}
          />
        </label>
      </div>
      <div role="status">
        {result ? (
          <>
            <strong>
              {result.status === "verify"
                ? t(
                    "Check the payment status first.",
                    "पहले भुगतान की स्थिति जाँचें।",
                  )
                : result.status === "ready"
                  ? t(
                      "You have enough set aside today.",
                      "आज पर्याप्त रकम उपलब्ध है।",
                    )
                  : result.status === "pending"
                    ? t(
                        "You still need " +
                          rupees(result.remaining) +
                          " to clear before debit.",
                        "कटौती से पहले " +
                          rupees(result.remaining) +
                          " और आने ज़रूरी हैं।",
                      )
                    : t(
                        rupees(result.gap) + " still short before debit.",
                        "कटौती से पहले " + rupees(result.gap) + " की कमी है।",
                      )}
            </strong>
            <p>
              {result.status === "verify"
                ? t(
                    "This debit is due today or has passed. Check with your bank and insurer before paying again.",
                    "कटौती की तारीख आज है या बीत चुकी है। दोबारा भुगतान से पहले बैंक और बीमाकर्ता से पूछें।",
                  )
                : t(
                    rupees(result.free) +
                      " available after essentials. Only money arriving before debit day counts. Confirm the actual credit.",
                    "ज़रूरी खर्च के बाद " +
                      rupees(result.free) +
                      " उपलब्ध हैं। कटौती से पहले आई रकम ही गिनें। खाते में रकम जाँचें।",
                  )}
            </p>
          </>
        ) : (
          hasValues && (
            <p>
              {t(
                "Enter a positive premium and a future payday. Use whole rupees.",
                "प्रीमियम शून्य से ज़्यादा और वेतन की तारीख आज के बाद की रखें। पूरे रुपये लिखें।",
              )}
            </p>
          )
        )}
      </div>
      <p>
        {t(
          "A debit shortfall does not establish a lapse. Ask your insurer about retries, the grace period and the last payment date for your policy.",
          "रकम कम पड़ने से पॉलिसी बंद होने की पुष्टि नहीं होती। दोबारा कटौती, छूट अवधि और आखिरी तारीख बीमाकर्ता से पूछें।",
        )}{" "}
        <a
          href="https://www.sbilife.co.in/en/faq"
          target="_blank"
          rel="noreferrer"
        >
          SBI Life FAQ ↗
        </a>
      </p>
    </details>
  );
}

function AskHR({ t, close }: { t: Phrase; close: () => void }) {
  const [next, setNext] = useState(false);
  const [state, setState] = useState("");
  const message = next
    ? t(
        "Hi, could you confirm whether my benefits include group life insurance? When does my cover start, what is the death benefit, and do I need to enrol or name a nominee? Please share the certificate and any waiting period or eligibility rules.",
        "नमस्ते, क्या मुझे कंपनी से समूह जीवन बीमा मिलेगा? कवर किस तारीख से शुरू होगा, मृत्यु लाभ कितना है और क्या मुझे पंजीकरण या नॉमिनी दर्ज करना होगा? कृपया प्रमाणपत्र, पात्रता और प्रतीक्षा अवधि की जानकारी भेजें।",
      )
    : t(
        "Hi, could you confirm the last day my group life insurance covers me, the death benefit and any continuation options after I leave? Please share my certificate and tell me how my nominee can contact the insurer.",
        "नमस्ते, कृपया बताएं कि मेरा समूह जीवन बीमा किस तारीख तक लागू रहेगा, मृत्यु लाभ कितना है और नौकरी छोड़ने के बाद कवर जारी रखने के क्या विकल्प हैं। कृपया मेरा प्रमाणपत्र और नॉमिनी के लिए बीमाकर्ता का संपर्क साझा करें।",
      );
  return (
    <dialog
      ref={(node) => {
        if (node && !node.open) node.showModal();
      }}
      className="hr-script"
      onCancel={close}
      aria-labelledby="hr-label"
    >
      <div className="section-title">
        <h2 id="hr-label">{t("Ask HR for the dates", "एचआर से तारीखें पूछें")}</h2>
        <button
          className="icon-button"
          aria-label={t("Close", "बंद करें")}
          onClick={close}
        >
          <X size={19} />
        </button>
      </div>
      <div className="job-toggle">
        {[false, true].map((b) => (
          <button
            key={+b}
            aria-pressed={b === next}
            onClick={() => {
              setNext(b);
              setState("");
            }}
          >
            {b
              ? t("New employer", "नई कंपनी")
              : t("Current employer", "मौजूदा कंपनी")}
          </button>
        ))}
      </div>
      <textarea
        aria-label={t("Message to HR", "एचआर के लिए संदेश")}
        readOnly
        value={message}
        onFocus={(e) => {
          e.target.select();
        }}
      />
      <p>
        {t(
          "This draft contains no salary or family details. Nothing is sent automatically.",
          "इस संदेश में वेतन या परिवार की जानकारी नहीं है। कोई संदेश अपने आप नहीं भेजा जाएगा।",
        )}
      </p>
      <button
        className="button primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(message);
            setState(t("Copied", "कॉपी किया"));
          } catch {
            setState(t("Select the text to copy", "संदेश चुनकर कॉपी करें"));
          }
        }}
      >
        <Copy size={16} />{" "}
        <span role="status">{state || t("Copy message", "संदेश कॉपी करें")}</span>
      </button>
    </dialog>
  );
}

type Stage = "before" | "between" | "after";
export function JobSwitch() {
  const [hi, setHi] = useState(false);
  const t: Phrase = (en, hn) => (hi ? hn : en);
  const [mode, setMode] = useState<"sample" | "own">("sample");
  const [sample, setSample] = useState(firstJobExample),
    [own, setOwn] = useState(ownValues);
  const [showHR, setShowHR] = useState(false);
  const [stage, setStage] = useState<Stage>("between");
  const v = mode === "sample" ? sample : own;
  const range = coverBreak(v.last, v.first);
  const selected = stage === "between" && range?.days === 0 ? "after" : stage;
  const plans = compareJobs(v);
  const data = plans?.[selected];
  const date = (iso: string) =>
    calendarDay(iso) === null
      ? "—"
      : new Intl.DateTimeFormat(hi ? "hi-IN" : "en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(iso));
  function update(changes: Partial<SwitchValues>) {
    (mode === "sample" ? setSample : setOwn)({ ...v, ...changes });
  }
  function field(
    key: Exclude<keyof SwitchValues, "householdMonths" | "studyMonths">,
    label: string,
  ) {
    return (
      <Money
        t={t}
        name={label}
        value={v[key]}
        set={(val) => update({ [key]: val })}
      />
    );
  }
  const stages: Stage[] =
    range?.days === 0 ? ["before", "after"] : ["before", "between", "after"];
  const labels = {
    before: t("Current job", "मौजूदा नौकरी"),
    between: range
      ? t("Between jobs", "बीच के दिन")
      : t("No work cover", "कंपनी कवर बिना"),
    after: t("New job", "नई नौकरी"),
  };
  const months = (n: number) =>
    t(n + " month" + (n === 1 ? "" : "s"), n + " महीने");
  return (
    <div className="job-page" lang={hi ? "hi" : "en-IN"}>
      <header>
        <div className="container header-inner">
          <a href="#overview" className="brand">
            <img src="/saath.svg" width={39} height={39} alt="" />
            Saath
          </a>
          <div className="job-links">
            <button className="text-link" onClick={() => setHi(!hi)}>
              <Languages size={17} />
              {t("हिन्दी", "English")}
            </button>
            <a className="button secondary" href="#overview">
              {t("Household planner", "घरेलू योजना")} <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </header>
      <main className="container">
        <div className="job-hero">
          <div>
            <span className="eyebrow">
              <BriefcaseBusiness size={15} />
              {t("Changing jobs", "नौकरी बदलते समय")}
            </span>
            <h1>
              {t("Does your life cover", "क्या नौकरी बदलने पर")}
              <br />
              <em>{t("come with you?", "जीवन बीमा साथ रहेगा?")}</em>
            </h1>
            <p>
              {mode === "sample"
                ? t(
                    "Asha, 23, helps pay for groceries and her sister’s studies. If she died between jobs, how long could her family cover those costs?",
                    "23 साल की आशा घर के राशन और बहन की पढ़ाई में मदद करती है। नौकरी बदलते समय उसकी मृत्यु हो जाए तो परिवार कब तक ये खर्च उठा पाएगा?",
                  )
                : t(
                    "Enter the bills your family relies on you for. Compare what they could pay if you died before, during or after your job change.",
                    "वे खर्च भरें जो आपका परिवार आपकी मदद से चलाता है। देखें कि नौकरी बदलने से पहले, बीच में या बाद में आपकी मृत्यु हो जाए तो परिवार कब तक ये खर्च उठा पाएगा।",
                  )}
            </p>
            <div className="job-toggle">
              {(["sample", "own"] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => {
                    setMode(m);
                    setStage("between");
                  }}
                >
                  {m === "sample"
                    ? t("Asha’s example", "आशा का उदाहरण")
                    : t("My numbers", "मेरी जानकारी")}
                </button>
              ))}
            </div>
          </div>
          <img src="/first-job.webp" alt="" width="1100" height="733" />
        </div>
        <section
          className="job-dates card"
          aria-label={t("Workplace cover dates", "कंपनी के कवर की तारीखें")}
        >
          <div className="job-range">
            <label>
              {t("Last day covered at current job", "मौजूदा कवर का आखिरी दिन")}
              <input
                type="date"
                value={v.last}
                onChange={(e) => {
                  update({ last: e.target.value });
                  setStage("between");
                }}
              />
            </label>
            <div
              className={"job-break" + (range?.days === 0 ? " joined" : "")}
              aria-live="polite"
            >
              <strong>
                {!range
                  ? t("Dates to confirm", "तारीखें जाँचें")
                  : range.days === 0
                    ? t("No gap in dates", "तारीखों में अंतर नहीं")
                    : t(
                        range.days +
                          " day" +
                          (range.days === 1 ? "" : "s") +
                          " between covers",
                        range.days + " दिन का अंतर",
                      )}
              </strong>
              <s aria-hidden="true" />
              <span>
                {range?.from && range.through
                  ? date(range.from) + " – " + date(range.through)
                  : range
                    ? t("Coverage terms can differ", "शर्तें अलग हो सकती हैं")
                    : t("Compare without work cover", "कंपनी कवर के बिना भी देखें")}
              </span>
            </div>
            <label>
              {t("First day covered at new job", "नए कवर का पहला दिन")}
              <input
                type="date"
                value={v.first}
                onChange={(e) => {
                  update({ first: e.target.value });
                  setStage("between");
                }}
              />
            </label>
            <button className="button primary" onClick={() => setShowHR(true)}>
              <MessageCircle size={17} />
              {t("Ask HR", "एचआर से पूछें")}
            </button>
          </div>
          <p>
            {t(
              "Use group life insurance dates from HR or the insurer. They can differ from your work dates. Leave unknown dates blank.",
              "समूह जीवन बीमा की तारीखें एचआर या बीमाकर्ता से लें। ये नौकरी की तारीखों से अलग हो सकती हैं। अनजान तारीखें खाली छोड़ें।",
            )}
          </p>
        </section>
        <div
          className={mode === "own" ? "job-grid personal-inputs" : "job-grid"}
        >
          <section className="job-results" aria-labelledby="job-result-title">
            <div className="job-tabs">
              {stages.map((m) => (
                <button
                  key={m}
                  aria-pressed={selected === m}
                  onClick={() => setStage(m)}
                >
                  {labels[m]}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              <h2 id="job-result-title">
                {t("Family expenses funded", "परिवार के खर्च की व्यवस्था")}
              </h2>
              {!data || !plans ? (
                <p>
                  {t(
                    "Check the amounts to see your result.",
                    "नतीजे के लिए रकम जाँचें।",
                  )}
                </p>
              ) : !data.horizon ? (
                <p>
                  {t(
                    "Add a monthly responsibility to see a comparison. If nobody relies on these payments, there is no gap to show here.",
                    "तुलना के लिए मासिक खर्च भरें। अगर इन खर्चों पर कोई निर्भर नहीं है तो यहाँ कोई कमी नहीं है।",
                  )}
                </p>
              ) : (
                <>
                  <div className="job-runway">
                    <b>{data.funded}</b> {t("of", "/")} {months(data.horizon)}
                  </div>
                  {selected === "between" &&
                    plans.before.funded !== data.funded && (
                      <span className="job-comparison">
                        {t(
                          "With the current job benefit, the same family could fund " +
                            months(plans.before.funded) +
                            ".",
                          "मौजूदा कंपनी के लाभ के साथ परिवार " +
                            plans.before.funded +
                            " महीने के खर्च उठा पाएगा।",
                        )}
                      </span>
                    )}
                  <div className="job-bars" aria-hidden="true">
                    {data.ledger.map(({ left }, i) => (
                      <i key={i} className={left >= 0 ? "filled" : ""} />
                    ))}
                  </div>
                  <p>
                    {data.shortfall
                      ? t(
                          "The first shortfall is in month " +
                            (data.funded + 1) +
                            ". Over " +
                            months(data.horizon) +
                            ", the family would need " +
                            rupees(data.shortfall) +
                            " more for these bills.",
                          "महीना " +
                            (data.funded + 1) +
                            " आते ही रकम कम पड़ेगी। " +
                            data.horizon +
                            " महीनों में इन खर्चों के लिए " +
                            rupees(data.shortfall) +
                            " और चाहिए।",
                        )
                      : t(
                          "The resources entered cover all listed expenses for this period.",
                          "दर्ज रकम इस अवधि के सभी बताए गए खर्चों के लिए पर्याप्त है।",
                        )}
                  </p>
                  <dl>
                    {[
                      [t("Family savings", "परिवार की बचत"), v.savings],
                      [
                        t("Personal life benefit", "निजी जीवन बीमा"),
                        v.personal,
                      ],
                      [
                        t("Work life benefit", "कंपनी का जीवन बीमा"),
                        selected === "before"
                          ? v.current
                          : selected === "after"
                            ? v.next
                            : "0",
                      ],
                      [
                        t("Total cost of these bills", "इन खर्चों का कुल योग"),
                        data.needed,
                      ],
                    ].map(([label, n]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{rupees(Number(n))}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="job-caption">
                    {t(
                      "This assumes eligible death benefits are paid in full. Changing jobs alone pays nothing. Actual claim timing and eligibility vary.",
                      "यह उदाहरण मानता है कि पात्र मृत्यु लाभ पूरा मिलता है। सिर्फ नौकरी बदलने पर भुगतान नहीं मिलता। दावे की पात्रता और समय अलग हो सकते हैं।",
                    )}
                  </p>
                </>
              )}
            </div>
          </section>
          <section className="job-edit card">
            <div className="section-title">
              <h2>
                <PencilLine size={18} />
                {t("What do you help pay for?", "आप कौन से खर्च उठाते हैं?")}
              </h2>
              <button
                className="text-link"
                onClick={() => {
                  if (mode === "sample") setSample(firstJobExample);
                  else setOwn(ownValues);
                  setStage("between");
                }}
              >
                <RotateCcw size={14} />
                {t("Reset", "रीसेट")}
              </button>
            </div>
            {(["household", "study"] as const).map((key, i) => {
              const duration =
                key === "household" ? "householdMonths" : "studyMonths";
              return (
                <div className="job-commitment" key={key}>
                  <span>
                    {i ? <GraduationCap size={23} /> : <House size={21} />}
                  </span>
                  {field(
                    key,
                    i
                      ? t("Education per month", "हर महीने पढ़ाई")
                      : t("Home expenses per month", "हर महीने घर का खर्च"),
                  )}
                  <label>
                    {t("For", "अवधि")}
                    <select
                      aria-label={
                        i
                          ? t("Education duration", "पढ़ाई की अवधि")
                          : t("Home expense duration", "घरेलू खर्च की अवधि")
                      }
                      value={v[duration]}
                      onChange={(e) =>
                        update({ [duration]: Number(e.target.value) })
                      }
                    >
                      {[1, 3, 6, 12, 18, 24, 36, 48, 60].map((n) => (
                        <option key={n} value={n}>
                          {months(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              );
            })}
            <h3>{t("What could the family use?", "परिवार के लिए उपलब्ध रकम")}</h3>
            <div className="job-fields">
              {field(
                "savings",
                t("Available family savings", "उपलब्ध पारिवारिक बचत"),
              )}
              {field("personal", t("Personal life cover", "निजी जीवन बीमा"))}
              {field(
                "current",
                t("Current job life cover", "मौजूदा कंपनी का कवर"),
              )}
              {field("next", t("New job life cover", "नई कंपनी का कवर"))}
            </div>
            <p>
              {t(
                "Use life benefits only. Leave unverified amounts at ₹0. Exclude health insurance and any cash reserved for emergencies.",
                "सिर्फ जीवन बीमा लाभ गिनें। अपुष्ट रकम ₹0 रखें। स्वास्थ्य बीमा और आपातकालीन बचत शामिल न करें।",
              )}
            </p>
          </section>
        </div>
        <div className="job-private">
          <LockKeyhole size={15} />
          {t(
            "This check runs on your device. Amounts clear when you open the household planner.",
            "गणना आपके डिवाइस पर होती है। घरेलू योजना खोलने पर ये रकम मिट जाती हैं।",
          )}
        </div>
        <NextDebit t={t} />
        <details className="job-tools">
          <summary>
            <BriefcaseBusiness size={20} />
            {t("Why check the dates?", "तारीखें क्यों जाँचें?")}
            <ChevronDown size={18} />
          </summary>
          <p>
            {t(
              "For example, SBI Life Group Cover Shield links membership to eligibility and employment, with exceptions in clause 3.1.4. Other schemes can differ. Ask for your certificate and confirm the last and first covered dates, including waiting periods.",
              "उदाहरण के लिए, एसबीआई लाइफ़ ग्रुप कवर शील्ड की धारा 3.1.4 में पात्रता, रोजगार और अपवाद बताए गए हैं। आपकी शर्तें अलग हो सकती हैं। प्रमाणपत्र, प्रतीक्षा अवधि और कवर की तारीखें जाँचें।",
            )}{" "}
            <a
              target="_blank"
              rel="noreferrer"
              href="https://www.sbilife.co.in/documents/d/sbil/sbi-life-group-cover-shield-policy-document#page=29"
            >
              {t("Policy wording", "पॉलिसी की शर्तें")} ↗
            </a>
          </p>
          <p>
            {t(
              "We count only the days strictly between the two inclusive dates. When dates touch or overlap, the comparison shows the two jobs separately. We never add both workplace benefits together. For each scenario, we subtract the listed costs month by month until each ends. Only fully funded months count. This illustration excludes inflation, returns, debts, tax and other expenses. It cannot verify a policy or recommend a cover amount.",
              "दोनों तारीखों के बीच के दिन गिने जाते हैं। तारीखें मिलने या एक दूसरे पर आने पर दोनों नौकरियों के लाभ अलग दिखाए जाते हैं। मासिक खर्च उनकी अवधि तक घटते हैं। सिर्फ पूरे महीनों की गिनती होती है। महँगाई, रिटर्न, कर्ज़, कर और अन्य खर्च शामिल नहीं हैं। यह पॉलिसी की पुष्टि या बीमा राशि की सलाह नहीं है।",
            )}
          </p>
        </details>
        <footer>
          <span className="brand">
            <img src="/saath.svg" alt="" />
            Saath
          </span>
          <p>
            {t(
              "Independent life insurance planning prototype",
              "स्वतंत्र जीवन बीमा योजना का नमूना",
            )}
          </p>
          <a href="#payday" className="text-link">
            {t("Check annual premium timing", "साल भर का प्रीमियम जाँचें")}{" "}
            <ArrowRight size={15} />
          </a>
        </footer>
      </main>
      {showHR && <AskHR t={t} close={() => setShowHR(false)} />}
    </div>
  );
}

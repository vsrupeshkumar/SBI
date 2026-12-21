import { Guide, LanguagePicker } from "./Guide";
import {
  readLanguage,
  rememberLanguage,
  languages,
  type GuideState,
} from "../guide";
import { useEffect, useState } from "react";
import {
  Presentation,
  ShieldCheck,
  ArrowDown,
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
  jobStages,
  type Stage,
  upcomingExample,
  indiaToday,
  type ExtraBill,
  ownValues,
  moneyValue,
  checkNextDebit,
  type SwitchValues,
} from "../transition";
import { rupees } from "../format";
import "./job-switch.css";
import "./balance-explorer.css";
import { BalanceExplorer } from "./BalanceExplorer";
import "./switch-layout.css";
import type { Scenario } from "./SaveScenario";
import { LivePitch } from "./LivePitch";
import { FundingTarget } from "./FundingTarget";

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
  const [today, setToday] = useState(() => indiaToday());
  useEffect(() => {
    const refresh = () => setToday(indiaToday());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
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

function AskHR({
  t,
  close,
  last,
  first,
}: {
  t: Phrase;
  close: () => void;
  last: string;
  first: string;
}) {
  const [next, setNext] = useState(false);
  const [state, setState] = useState("");
  const draft = next
    ? t(
        "Hi, could you confirm whether my benefits include group life insurance? When does my cover start, what is the death benefit, and do I need to enrol or name a nominee? Please share the certificate and any waiting period or eligibility rules.",
        "नमस्ते, क्या मुझे कंपनी से समूह जीवन बीमा मिलेगा? कवर किस तारीख से शुरू होगा, मृत्यु लाभ कितना है और क्या मुझे पंजीकरण या नॉमिनी दर्ज करना होगा? कृपया प्रमाणपत्र, पात्रता और प्रतीक्षा अवधि की जानकारी भेजें।",
      )
    : t(
        "Hi, could you confirm the last day my group life insurance covers me, the death benefit and any continuation options after I leave? Please share my certificate and tell me how my nominee can contact the insurer.",
        "नमस्ते, कृपया बताएं कि मेरा समूह जीवन बीमा किस तारीख तक लागू रहेगा, मृत्यु लाभ कितना है और नौकरी छोड़ने के बाद कवर जारी रखने के क्या विकल्प हैं। कृपया मेरा प्रमाणपत्र और नॉमिनी के लिए बीमाकर्ता का संपर्क साझा करें।",
      );
  const known = next ? first : last;
  const suggested =
    draft +
    (known === "—"
      ? ""
      : t(` Is ${known} the correct date?`, ` क्या ${known} सही तारीख है?`));
  const [edits, setEdits] = useState<
    Partial<Record<"before" | "after", string>>
  >({});
  const employer = next ? "after" : "before";
  const message = edits[employer] ?? suggested;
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
        value={message}
        onChange={(e) => {
          setEdits({ ...edits, [employer]: e.target.value });
          setState("");
        }}
      />
      <p>
        {t(
          "Edit each message before copying. Changes clear when you close this window. Nothing is sent automatically.",
          "कॉपी करने से पहले संदेश बदलें। विंडो बंद करने पर बदलाव मिटेंगे। कोई संदेश अपने आप नहीं भेजा जाएगा।",
        )}
      </p>
      {message !== suggested && (
        <button
          className="text-link"
          onClick={() => {
            setEdits({ ...edits, [employer]: undefined });
            setState("");
          }}
        >
          {t("Restore draft", "मूल संदेश लौटाएँ")}
        </button>
      )}
      <button
        className="button primary"
        aria-label={t("Copy message", "संदेश कॉपी करें")}
        disabled={!message.trim()}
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

export function JobSwitch({
  offline = false,
  present = false,
  initial,
  shell,
}: {
  offline?: boolean;
  present?: boolean;
  initial?: Scenario;
  shell?: string;
}) {
  const [pitch, setPitch] = useState(present);
  const [guide, setGuide] = useState<GuideState>(
    () =>
      initial?.guide ?? {
        language: initial ? (initial.hi ? "hi" : "en") : readLanguage(),
        meanings: true,
        step: 0,
        monthly: "",
      },
  );
  const [guided, setGuided] = useState(
    () =>
      !!initial?.guide ||
      location.hash === "#guide" ||
      !!document.getElementById("root")?.dataset.guide,
  );
  const [hi, setHi] = useState(
    initial?.hi ?? (guide.language === "hi" && !present),
  );
  function patch(change: Partial<GuideState>) {
    if (change.language) {
      rememberLanguage(change.language);
      setHi(change.language === "hi");
    }
    setGuide((prev) => ({ ...prev, ...change }));
  }
  function openGuide(language = guide.language) {
    patch({ language, step: 0 });
    setGuided(true);
  }
  useEffect(() => {
    const route = () => {
      if (location.hash === "#guide") patch({ step: 0 });
      setGuided(location.hash === "#guide");
    };
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const t: Phrase = (en, hn) => (hi ? hn : en);
  const [mode, setMode] = useState<"sample" | "own">(
    initial?.sample === false ? "own" : "sample",
  );
  const [sample, setSample] = useState(() =>
      initial?.sample ? initial.v : upcomingExample(),
    ),
    [own, setOwn] = useState(initial?.sample === false ? initial.v : ownValues);
  const [showHR, setShowHR] = useState(false);
  const [preview, setPreview] = useState<number | null>(
    initial?.preview ?? null,
  );
  const [goal, setGoal] = useState(initial?.goal ?? 6);
  const [stage, setStage] = useState<Stage>(initial?.stage ?? "between");
  const v = mode === "sample" ? sample : own;
  const range = coverBreak(v.last, v.first);
  const selected = stage === "between" && range?.days === 0 ? "after" : stage;
  const base = compareJobs(v);
  const plans = preview === null ? base : compareJobs(v, preview);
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
    setPreview(null);
    (mode === "sample" ? setSample : setOwn)({ ...v, ...changes });
  }
  function changeBill(index: number, patch: Partial<ExtraBill>) {
    update({
      bills: v.bills.map((bill, i) =>
        i === index ? { ...bill, ...patch } : bill,
      ),
    });
  }
  function field(
    key: Exclude<
      keyof SwitchValues,
      "householdMonths" | "studyMonths" | "personalWait" | "workWait" | "bills"
    >,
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
  const stages = jobStages(range);
  const labels = {
    before: t("Current job", "मौजूदा नौकरी"),
    between: range
      ? t("Between jobs", "बीच के दिन")
      : t("No work cover", "कंपनी कवर बिना"),
    after: t("New job", "नई नौकरी"),
  };
  const months = (n: number) =>
    t(n + " month" + (n === 1 ? "" : "s"), n + " महीने");
  const shortest = plans ? Math.min(...stages.map((s) => plans[s].funded)) : 0;
  function jump(id: string) {
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  function switchMode(m: "own" | "sample") {
    if (mode === m) return;
    setMode(m);
    setPreview(null);
    setGoal(6);
    setStage("between");
    patch({ step: 0, monthly: "" });
  }
  if (guided)
    return (
      <Guide
        scenario={{
          guide,
          v,
          goal,
          stage,
          hi,
          sample: mode === "sample",
          preview,
        }}
        clearPreview={() => setPreview(null)}
        patch={patch}
        update={(changes) => {
          if ("last" in changes || "first" in changes) setStage("between");
          update(changes);
        }}
        changeBill={changeBill}
        shell={shell}
        switchMode={switchMode}
        setGoal={setGoal}
        close={() => {
          setGuided(false);
          if (location.hash === "#guide") location.hash = "switch";
          window.scrollTo(0, 0);
        }}
      />
    );
  return (
    <div className="job-page" lang={hi ? "hi" : "en-IN"}>
      <header>
        <div className="container header-inner">
          <a href={offline ? "#root" : "#overview"} className="brand">
            <img src="/saath.svg" width={39} height={39} alt="" />
            Saath
          </a>
          <div className="switch-nav">
            <button onClick={() => jump("cover-dates")}>
              {t("Cover dates", "कवर की तारीखें")}
            </button>
            <button onClick={() => jump("expense-editor")}>
              {t("Family expenses", "परिवार के खर्च")}
            </button>
            <button onClick={() => jump("job-details")}>
              {t("Monthly breakdown", "मासिक हिसाब")}
            </button>
          </div>
          <div className="job-links">
            <button
              className="text-link"
              onClick={() => patch({ language: hi ? "en" : "hi" })}
            >
              <Languages size={17} />
              {t("हिन्दी", "English")}
            </button>
            {offline ? (
              <span>{t("Offline", "ऑफ़लाइन")}</span>
            ) : (
              <a className="button secondary" href="#overview">
                {t("Household planner", "घरेलू योजना")} <ArrowRight size={15} />
              </a>
            )}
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
              {plans?.before.horizon
                ? t(
                    `${mode === "sample" ? "Asha’s family" : "Your family"} would need ${rupees(plans.before.needed)} over ${months(plans.before.horizon)}. See how a job change affects the bills they can pay on time.`,
                    `${mode === "sample" ? "आशा के परिवार" : "आपके परिवार"} को ${months(plans.before.horizon)} में ${rupees(plans.before.needed)} चाहिए। देखें कि नौकरी बदलने पर कौन से खर्च समय पर पूरे होंगे।`,
                  )
                : t(
                    "Enter the bills your family depends on to compare life cover across jobs.",
                    "अलग-अलग नौकरियों में जीवन बीमा की तुलना के लिए परिवार के खर्च भरें।",
                  )}
            </p>
            <div className="guide-launch">
              <button className="button primary" onClick={() => openGuide()}>
                {t("Start guided check", "चरणों में जाँचें")}
                <ArrowRight size={16} />
              </button>
              <LanguagePicker language={guide.language} choose={openGuide} />
              <small>
                {Object.keys(languages).length} {t("languages", "भाषाएँ")}
              </small>
            </div>
            <div className="switch-actions">
              <div className="job-toggle">
                {(["sample", "own"] as const).map((m) => (
                  <button
                    key={m}
                    aria-pressed={mode === m}
                    onClick={() => switchMode(m)}
                  >
                    {m === "sample"
                      ? t("Asha’s example", "आशा का उदाहरण")
                      : t("My numbers", "मेरी जानकारी")}
                  </button>
                ))}
              </div>
              {data?.horizon ? (
                <button
                  className="text-link open-pitch"
                  onClick={() => setPitch(true)}
                >
                  <Presentation size={18} />{" "}
                  {t("Present this scenario", "यह स्थिति दिखाएँ")}
                </button>
              ) : null}
            </div>
          </div>
          <figure className="switch-visual">
            <img src="/first-job.webp" alt="" width="1100" height="733" />
            {data?.horizon ? (
              <button
                className="hero-metric"
                onClick={() => jump("funding-summary")}
              >
                <svg
                  width="46"
                  height="46"
                  viewBox="0 0 46 46"
                  aria-hidden="true"
                >
                  <circle
                    cx="23"
                    cy="23"
                    r="20"
                    fill="none"
                    stroke="#e4ede7"
                    strokeWidth="4"
                  />
                  <circle
                    cx="23"
                    cy="23"
                    r="20"
                    fill="none"
                    stroke="#13806b"
                    strokeWidth="4"
                    strokeLinecap="round"
                    transform="rotate(-90 23 23)"
                    pathLength="100"
                    strokeDasharray={(100 * shortest) / data.horizon + " 100"}
                  />
                  <ShieldCheck size={21} x={12.5} y={12.5} />
                </svg>
                <span>
                  {t("Shortest runway", "सबसे कम अवधि")}
                  <b>{months(shortest)}</b>
                </span>
                <ArrowDown size={15} />
              </button>
            ) : null}
          </figure>
        </div>
        <section
          className="job-dates card"
          id="cover-dates"
          tabIndex={-1}
          aria-label={t("Workplace cover dates", "कंपनी के कवर की तारीखें")}
        >
          <div className="date-heading">
            <CalendarDays size={19} />
            <h2>{t("Workplace cover dates", "कंपनी के कवर की तारीखें")}</h2>
          </div>
          <div className="job-range">
            <label>
              {t("Last day covered at current job", "मौजूदा कवर का आखिरी दिन")}
              <span className="cover-input">
                <input
                  type="date"
                  value={v.last}
                  onChange={(e) => {
                    update({ last: e.target.value });
                    setStage("between");
                  }}
                />
                {v.last && (
                  <span aria-hidden="true">
                    {date(v.last)}
                    <CalendarDays size={16} />
                  </span>
                )}
              </span>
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
              <span className="cover-input">
                <input
                  type="date"
                  value={v.first}
                  onChange={(e) => {
                    update({ first: e.target.value });
                    setStage("between");
                  }}
                />
                {v.first && (
                  <span aria-hidden="true">
                    {date(v.first)}
                    <CalendarDays size={16} />
                  </span>
                )}
              </span>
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
        {base && plans && plans.before.horizon > 0 && (
          <FundingTarget
            applyDelays={(personalWait, workWait) =>
              update({ personalWait, workWait })
            }
            key={mode}
            stage={selected}
            shell={shell}
            inspect={(s) => {
              setStage(s);
              jump("job-details");
            }}
            {...{
              plans,
              base,
              range,
              labels,
              v,
              hi,
              t,
              date,
              goal,
              setGoal,
              preview,
              setPreview,
            }}
            sample={mode === "sample"}
          />
        )}
        <div
          className={mode === "own" ? "job-grid personal-inputs" : "job-grid"}
        >
          <section
            id="job-details"
            tabIndex={-1}
            className="job-results"
            aria-labelledby="job-result-title"
          >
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
                {t(
                  "Full months before the first shortfall",
                  "पहली कमी से पहले पूरे महीने",
                )}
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
                  {preview !== null && (
                    <p>
                      {t("Savings preview", "बचत का अनुमान")} · +
                      {rupees(preview)}
                    </p>
                  )}
                  <div className="job-runway">
                    <b>{data.funded}</b> {t("of", "/")} {months(data.horizon)}
                  </div>
                  {data.immediateFunded > data.funded && (
                    <p>
                      {t(
                        `With immediate payouts, the money would last ${months(data.immediateFunded)}.`,
                        `तुरंत भुगतान मिलने पर रकम ${months(data.immediateFunded)} तक चलेगी।`,
                      )}
                    </p>
                  )}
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
                </>
              )}
            </div>
            {data && data.horizon > 0 && (
              <>
                <BalanceExplorer key={mode + selected} data={data} t={t} />
                {data.peakGap ? (
                  <div className="job-gap">
                    <strong>
                      {t(
                        `First shortfall in month ${data.funded + 1}`,
                        `पहली कमी महीने ${data.funded + 1} में`,
                      )}
                    </strong>
                    <p>
                      {t(
                        `An extra ${rupees(data.peakGap)} in savings today would cover every bill on time. The largest gap is in month ${data.peakMonth}.`,
                        `आज ${rupees(data.peakGap)} की अतिरिक्त बचत हो तो सभी खर्च समय पर पूरे होंगे। सबसे बड़ी कमी महीने ${data.peakMonth} में है।`,
                      )}
                    </p>
                    {data.peakGap > data.shortfall && (
                      <p>
                        {t(
                          `Of that, ${rupees(data.peakGap - data.shortfall)} is needed only while waiting. After all payouts, the remaining shortfall is ${rupees(data.shortfall)}.`,
                          `इसमें से ${rupees(data.peakGap - data.shortfall)} सिर्फ भुगतान मिलने तक चाहिए। सभी भुगतान मिलने के बाद ${rupees(data.shortfall)} की कमी रहेगी।`,
                        )}
                      </p>
                    )}
                  </div>
                ) : (
                  <p>
                    {t(
                      "Every listed bill can be paid on time.",
                      "दर्ज सभी खर्च समय पर पूरे हो सकते हैं।",
                    )}
                  </p>
                )}
                <dl>
                  {[
                    [
                      t("Family savings", "परिवार की बचत"),
                      Number(v.savings) + (preview ?? 0),
                    ],
                    [t("Personal life benefit", "निजी जीवन बीमा"), v.personal],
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

            {data && data.horizon > 0 && (
              <details className="job-ledger">
                <summary>
                  {t("Check month by month", "हर महीने का हिसाब देखें")}
                </summary>
                <p>
                  {t(
                    "Start with savings. Add payouts before bills and carry any unpaid amount forward. Negative balances show unpaid bills.",
                    "बचत में बीमा भुगतान जोड़कर खर्च घटाएँ। बची हुई कमी अगले महीने भी गिनी जाती है। ऋणात्मक शेष बकाया खर्च दिखाता है।",
                  )}
                </p>
                <div
                  tabIndex={0}
                  role="region"
                  aria-label={t("Monthly balances", "मासिक शेष")}
                >
                  <table>
                    <thead>
                      <tr>
                        {[
                          t("Month", "महीना"),
                          t("Payout", "भुगतान"),
                          t("Bills", "खर्च"),
                          t("Balance", "शेष"),
                        ].map((h) => (
                          <th key={h} scope="col">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.ledger.map(({ due, received, left }, i) => (
                        <tr key={i}>
                          <th scope="row">{i + 1}</th>
                          <td>{rupees(received)}</td>
                          <td>{rupees(due)}</td>
                          <td className={left < 0 ? "negative" : ""}>
                            {rupees(left)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </section>
          <section className="job-edit card" id="expense-editor" tabIndex={-1}>
            <div className="section-title">
              <h2>
                <PencilLine size={18} />
                {t("What do you help pay for?", "आप कौन से खर्च उठाते हैं?")}
              </h2>
              <button
                className="text-link"
                onClick={() => {
                  setPreview(null);
                  setGoal(6);
                  if (mode === "sample") setSample(upcomingExample());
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
                      {Array.from({ length: 120 }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {months(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              );
            })}
            {v.bills.map((bill, i) => (
              <fieldset className="additional-bill" key={i}>
                <legend>
                  {t("Expense", "खर्च")} {i + 1}
                </legend>
                <label>
                  {t("Expense name", "खर्च का नाम")}
                  <input
                    maxLength={60}
                    value={bill.name}
                    onChange={(e) => changeBill(i, { name: e.target.value })}
                  />
                </label>
                <Money
                  t={t}
                  name={t("Monthly amount", "मासिक रकम")}
                  value={bill.amount}
                  set={(amount) => changeBill(i, { amount })}
                />
                <label>
                  {t("Start month", "शुरुआती महीना")}
                  <select
                    value={bill.start}
                    onChange={(e) => {
                      const start = Number(e.target.value);
                      changeBill(i, {
                        start,
                        months: Math.min(bill.months, 121 - start),
                      });
                    }}
                  >
                    {Array.from({ length: 120 }, (_, n) => (
                      <option key={n}>{n + 1}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Duration", "अवधि")}
                  <select
                    value={bill.months}
                    onChange={(e) =>
                      changeBill(i, { months: Number(e.target.value) })
                    }
                  >
                    {Array.from({ length: 121 - bill.start }, (_, n) => (
                      <option value={n + 1} key={n}>
                        {months(n + 1)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="text-link"
                  onClick={() =>
                    update({ bills: v.bills.filter((_, j) => i !== j) })
                  }
                >
                  <X size={14} />
                  {t("Remove expense", "खर्च हटाएँ")}
                </button>
              </fieldset>
            ))}
            <button
              className="text-link add-bill"
              onClick={() =>
                update({
                  bills: [
                    ...v.bills,
                    { name: "", amount: "0", start: 1, months: 1 },
                  ],
                })
              }
            >
              + {t("Add an expense", "खर्च जोड़ें")}
            </button>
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
            <h3>
              {t("What if a payout takes time?", "अगर बीमा भुगतान में देर हो तो?")}
            </h3>
            <div className="job-fields">
              {(["personalWait", "workWait"] as const).map((key) => (
                <label key={key}>
                  {key === "personalWait"
                    ? t("Personal cover wait", "निजी बीमा में देरी")
                    : t("Work cover wait", "कंपनी बीमा में देरी")}
                  <select
                    value={v[key]}
                    onChange={(e) => update({ [key]: Number(e.target.value) })}
                  >
                    {Array.from({ length: 13 }, (_, n) => (
                      <option key={n} value={n}>
                        {n ? months(n) : t("Immediate", "तुरंत")}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p>
              {["personalWait", "workWait"].map((key) => {
                if (
                  key === "workWait"
                    ? !(Number(v.current) > 0 || Number(v.next) > 0)
                    : !(Number(v.personal) > 0)
                )
                  return null;
                const wait = key === "workWait" ? v.workWait : v.personalWait;
                const name =
                  key === "workWait"
                    ? t("Work", "कंपनी")
                    : t("Personal", "निजी");
                return (
                  <span key={key}>
                    {wait
                      ? t(
                          `${name} cover would pay before month ${wait + 1}’s bills. `,
                          `${name} बीमा का भुगतान महीने ${wait + 1} के खर्च से पहले होगा। `,
                        )
                      : t(
                          `${name} cover is counted before the first bill. `,
                          `${name} बीमा पहले खर्च से पहले गिना जाता है। `,
                        )}
                  </span>
                );
              })}
              {t(
                "These are assumptions for eligible claims. Workplace benefits are excluded between jobs.",
                "ये पात्र दावों के अनुमान हैं। बीच के दिनों में कंपनी का लाभ शामिल नहीं है।",
              )}
            </p>
          </section>
        </div>
        <div className="job-private">
          <LockKeyhole size={15} />
          {offline
            ? t(
                "Only saved copies retain your inputs. Keep them private. External policy links require internet.",
                "सहेजी गई प्रतियों में आपकी जानकारी रहेगी। उन्हें निजी रखें। बाहरी लिंक के लिए इंटरनेट चाहिए।",
              )
            : t(
                "This check runs on your device. Amounts clear when you open the household planner.",
                "गणना आपके डिवाइस पर होती है। घरेलू योजना खोलने पर ये रकम मिट जाती हैं।",
              )}
        </div>
        <NextDebit t={t} />
        {!offline && (
          <a className="job-launch" href="#track">
            <CalendarDays size={18} />
            {t(
              "Track monthly savings and premium payments",
              "मासिक बचत और प्रीमियम भुगतान दर्ज करें",
            )}{" "}
            <ArrowRight size={16} />
          </a>
        )}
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
          {!offline && (
            <a href="#payday" className="text-link">
              {t("Check annual premium timing", "साल भर का प्रीमियम जाँचें")}{" "}
              <ArrowRight size={15} />
            </a>
          )}
        </footer>
      </main>
      {pitch && plans && base && (
        <LivePitch
          {...{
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
            goal,
          }}
          sample={mode === "sample"}
          close={() => setPitch(false)}
        />
      )}
      {showHR && (
        <AskHR
          last={mode === "own" ? date(v.last) : "—"}
          first={mode === "own" ? date(v.first) : "—"}
          t={t}
          close={() => setShowHR(false)}
        />
      )}
    </div>
  );
}

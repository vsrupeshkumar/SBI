import { stressModel } from "../stress";
import { useEffect, useRef } from "react";
import { ArrowRight, Languages, Plus, Check, X } from "lucide-react";
import {
  languages,
  normalizeDigits,
  savingsPath,
  depositSchedule,
  depositCalendar,
  type Language,
  type GuideState,
} from "../guide";
import strings from "../guide-strings.json";
import {
  compareJobs,
  coverBreak,
  fundingTarget,
  indiaToday,
  moneyValue,
  type SwitchValues,
  type ExtraBill,
} from "../transition";
import { SaveScenario, type Scenario } from "./SaveScenario";
import "./guide.css";

export function LanguagePicker({
  language,
  choose,
}: {
  language: Language;
  choose: (l: Language) => void;
}) {
  return (
    <label className="language-picker">
      <Languages size={19} />
      <select
        dir="ltr"
        aria-label="Language"
        value={language}
        onChange={(e) => choose(e.target.value as Language)}
      >
        {Object.entries(languages).map(([code, [native, english]]) => (
          <option value={code} key={code}>
            {code === "en" ? english : native + " · " + english}
          </option>
        ))}
      </select>
    </label>
  );
}
type Key = keyof typeof strings.en;
const steps = ["dates", "bills", "cover", "plan"] as const;
type Props = {
  scenario: Scenario & { guide: GuideState };
  shell?: string;
  patch: (change: Partial<GuideState>) => void;
  update: (change: Partial<SwitchValues>) => void;
  changeBill: (i: number, change: Partial<ExtraBill>) => void;
  switchMode: (mode: "own" | "sample") => void;
  setGoal: (n: number) => void;
  clearPreview: () => void;
  close: () => void;
};
export function Guide({
  scenario,
  shell,
  patch,
  update,
  changeBill,
  switchMode,
  setGoal,
  clearPreview,
  close,
}: Props) {
  const {
    guide: { language, meanings, monthly, step },
    v,
    goal,
    sample,
  } = scenario;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);
  const pack = strings[language];
  const word = (k: Key) => (
    <span className="g-word">
      {pack[k]}
      {language !== "en" && meanings && (
        <small lang="en" dir="ltr">
          {strings.en[k]}
        </small>
      )}
    </span>
  );
  const formatter = new Intl.NumberFormat(language + "-IN", {
    maximumFractionDigits: 0,
  });
  const num = (n: number) => formatter.format(n);
  const cash = (n: number) => <bdi dir="ltr">₹{num(n)}</bdi>;
  const range = coverBreak(v.last, v.first);
  const plans = compareJobs(v, scenario.preview ?? 0);
  const costs = [v.household, v.study, ...v.bills.map((b) => b.amount)].map(
    moneyValue,
  );
  const validBills = costs.every((x) => x !== null);
  const hasBills = validBills && costs.some((x) => x > 0);
  const total = validBills
    ? costs.reduce(
        (sum, x, i) =>
          sum +
          x *
            (i === 0
              ? v.householdMonths
              : i === 1
                ? v.studyMonths
                : v.bills[i - 2].months),
        0,
      )
    : null;
  const target = plans?.before.horizon
    ? fundingTarget(plans, range, Math.min(goal, plans.before.horizon))
    : null;
  const risk =
    target && plans
      ? stressModel(v, plans, range, target.months, scenario.preview ?? 0)
      : null;
  const amount = moneyValue(monthly);
  const today = indiaToday();
  const path =
    target && (amount !== null || monthly === "")
      ? savingsPath(target.extra, amount ?? 0, v.last, today)
      : null;
  const suggested =
    target && path?.deposits ? Math.ceil(target.extra / path.deposits) : null;
  const schedule =
    target && amount
      ? depositSchedule(target.extra, amount, v.last, today)
      : null;
  function calendar() {
    if (!schedule?.entries.length) return;
    const url = URL.createObjectURL(
      new Blob([depositCalendar(schedule.entries)], {
        type: "text/calendar;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "Saath-savings.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  const date = (iso: string) =>
    new Intl.DateTimeFormat(language + "-IN", {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(iso));
  const allowed = [true, true, hasBills, !!target];
  const money = (key: Key, value: string, set: (s: string) => void) => (
    <label>
      {word(key)}
      <span className="g-money" dir="ltr">
        <span>₹</span>
        <input
          inputMode="numeric"
          value={value}
          placeholder="0"
          onFocus={(e) => e.target.select()}
          aria-invalid={
            moneyValue(value) === null && !(key === "monthly" && !value)
          }
          onChange={(e) => set(normalizeDigits(e.target.value))}
        />
      </span>
    </label>
  );
  const field = (
    key: "household" | "study" | "personal" | "savings" | "current" | "next",
    title: Key,
  ) => money(title, v[key], (s) => update({ [key]: s }));
  const count = (
    key: Key,
    n: number,
    set: (n: number) => void,
    max = 120,
    min = 1,
  ) => (
    <label>
      {word(key)}
      <select value={n} onChange={(e) => set(Number(e.target.value))}>
        {Array.from({ length: max - min + 1 }, (_, i) => (
          <option key={i} value={i + min}>
            {num(i + min)}
          </option>
        ))}
      </select>
    </label>
  );
  const metric = (key: Key, value: React.ReactNode) => (
    <div className="g-metric">
      {word(key)}
      <strong>{value}</strong>
    </div>
  );
  const invalid =
    (step === 1 && !validBills) ||
    (step === 2 && !plans) ||
    (step === 3 && !!target?.extra && monthly !== "" && amount === null);
  return (
    <main
      className="saath-guide"
      lang={language}
      dir={language === "ur" ? "rtl" : "ltr"}
    >
      <div className="g-wrap">
        <div className="g-header">
          <span className="brand" dir="ltr">
            <img src="/saath.svg" width="36" height="36" alt="" />
            Saath
          </span>
          <LanguagePicker
            language={language}
            choose={(language) => patch({ language })}
          />
        </div>
        <div className="g-tools">
          <button lang="en" onClick={close}>
            Detailed view · {language === "hi" ? "हिन्दी" : "English"}
          </button>
          {language !== "en" && (
            <label lang="en">
              <input
                type="checkbox"
                checked={meanings}
                onChange={(e) => patch({ meanings: e.target.checked })}
              />{" "}
              English meanings
            </label>
          )}
        </div>
        <div className="g-card">
          <div className="g-banner">
            <div className="g-modes">
              {(["sample", "own"] as const).map((k) => (
                <button
                  key={k}
                  aria-pressed={sample === (k === "sample")}
                  onClick={() => switchMode(k)}
                >
                  {word(k)}
                </button>
              ))}
            </div>
            <h1 ref={heading} tabIndex={-1}>
              {word(steps[step])}
            </h1>
          </div>
          <div role="navigation" className="g-steps">
            {steps.map((k, i) => (
              <button
                key={k}
                aria-current={step === i ? "step" : undefined}
                disabled={!allowed[i]}
                onClick={() => patch({ step: i })}
              >
                <b>{step > i ? <Check size={15} /> : num(i + 1)}</b>
                {word(k)}
              </button>
            ))}
          </div>
          <div className="g-content">
            {scenario.preview !== null && (
              <div className="g-result">
                {metric("preview", cash(scenario.preview))}
                <button className="g-link" onClick={clearPreview}>
                  <X size={16} />
                  {word("clear")}
                </button>
              </div>
            )}
            {step === 0 && (
              <>
                <p>{word("confirm")}</p>
                <div className="g-grid">
                  {(["last", "first"] as const).map((k) => (
                    <label key={k}>
                      {word(k)}
                      <input
                        type="date"
                        dir="ltr"
                        value={v[k]}
                        onChange={(e) => update({ [k]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
                <div className="g-result" role="status">
                  {metric("gap", range ? num(range.days) : "—")}
                  {range?.from && range.through && (
                    <p>
                      {date(range.from)} – {date(range.through)}
                    </p>
                  )}
                </div>
              </>
            )}
            {step === 1 && (
              <>
                {(["household", "study"] as const).map((k) => (
                  <div key={k} className="g-grid bill">
                    {field(k, k === "household" ? "home" : "study")}
                    {count(
                      "months",
                      v[k === "household" ? "householdMonths" : "studyMonths"],
                      (n) => update({ [k + "Months"]: n }),
                    )}
                  </div>
                ))}
                {v.bills.map((bill, i) => (
                  <div key={i} className="g-grid g-extra">
                    <label>
                      {word("name")}
                      <input
                        maxLength={60}
                        dir="auto"
                        value={bill.name}
                        onChange={(e) =>
                          changeBill(i, { name: e.target.value })
                        }
                      />
                    </label>
                    {money("amount", bill.amount, (amount) =>
                      changeBill(i, { amount }),
                    )}
                    {count("start", bill.start, (start) =>
                      changeBill(i, {
                        start,
                        months: Math.min(bill.months, 121 - start),
                      }),
                    )}
                    {count(
                      "months",
                      bill.months,
                      (months) => changeBill(i, { months }),
                      121 - bill.start,
                    )}
                    <button
                      className="g-link"
                      onClick={() =>
                        update({ bills: v.bills.filter((_, j) => j !== i) })
                      }
                    >
                      <X size={16} />
                      {word("remove")}
                    </button>
                  </div>
                ))}
                <button
                  className="g-link"
                  onClick={() =>
                    update({
                      bills: [
                        ...v.bills,
                        { name: "", amount: "0", start: 1, months: 1 },
                      ],
                    })
                  }
                >
                  <Plus size={16} />
                  {word("add")}
                </button>
                <div className="g-result" role="status">
                  {metric("total", total === null ? "—" : cash(total))}
                  {total === 0 && word("empty")}
                </div>
              </>
            )}
            {step === 2 && (
              <>
                {field("savings", "savings")}
                <div className="g-grid">
                  {field("personal", "personal")}
                  {count(
                    "wait",
                    v.personalWait,
                    (personalWait) => update({ personalWait }),
                    12,
                    0,
                  )}
                </div>
                <h2>{word("work")}</h2>
                <div className="g-grid">
                  {field("current", "before")}
                  {field("next", "after")}
                </div>
                {count(
                  "wait",
                  v.workWait,
                  (workWait) => update({ workWait }),
                  12,
                  0,
                )}
                <p>{word("privacy")}</p>
              </>
            )}
            {step === 3 && target && plans && (
              <>
                {count("target", target.months, setGoal, plans.before.horizon)}
                <div className="g-result" role="status">
                  {metric("extra", cash(target.extra))}
                  {risk && risk.extra > 0 && (
                    <div className="g-risk">
                      <div className="g-bar">
                        <span
                          style={{
                            width: (100 * risk.bridge) / risk.extra + "%",
                          }}
                        />
                      </div>
                      {metric("bridge", cash(risk.bridge))}
                      {metric("uncovered", cash(risk.uncovered))}
                      {risk.first && metric("firstShort", num(risk.first))}
                    </div>
                  )}
                </div>
                <h2>{word("funded")}</h2>
                {target.rows.map((row) => (
                  <div className="g-stage" key={row.stage}>
                    {metric(
                      row.stage === "between" && !range ? "unknown" : row.stage,
                      <bdi>
                        {num(row.funded)} / {num(target.months)}
                      </bdi>,
                    )}
                    <progress
                      max={target.months}
                      value={row.funded}
                      aria-label={pack[row.stage]}
                    />
                    {metric("extra", cash(row.extra))}
                  </div>
                ))}
                {target.extra > 0 && (
                  <>
                    {money("monthly", monthly, (monthly) => patch({ monthly }))}
                    {suggested !== null && suggested <= 999999999 && (
                      <button
                        className="g-link"
                        onClick={() => patch({ monthly: String(suggested) })}
                      >
                        {word("tryMonthly")} {cash(suggested)}
                      </button>
                    )}
                    {schedule && schedule.entries.length > 0 && (
                      <details className="g-calendar">
                        <summary>
                          {word("schedule")}{" "}
                          <bdi>
                            {num(schedule.entries.length)} /{" "}
                            {num(schedule.count)}
                          </bdi>
                        </summary>
                        {schedule.entries.map((entry) => (
                          <div key={entry.date}>
                            <span>{date(entry.date)}</span>
                            {cash(entry.amount)}
                          </div>
                        ))}
                        <button className="g-link" onClick={calendar}>
                          {word("reminders")} (.ics)
                        </button>
                      </details>
                    )}
                    {path && amount !== null && (
                      <div className="g-projection" role="status">
                        {metric(
                          "required",
                          path.required === null ? "∞" : num(path.required),
                        )}
                        {path.deposits === null ? (
                          word("confirm")
                        ) : (
                          <>
                            <p>
                              {word("firstDeposit")}
                              {date(today)} – {date(v.last)}
                            </p>
                            {metric("deposits", num(path.deposits))}
                            {metric("remaining", cash(path.remaining!))}
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
                <p>{word("privacy")}</p>
              </>
            )}
            {invalid && (
              <p className="g-error" role="alert">
                {word("valid")}
              </p>
            )}
            <div className="g-bottom">
              {step > 0 && (
                <button onClick={() => patch({ step: step - 1 })}>
                  {word("back")}
                </button>
              )}
              {step < 3 ? (
                <button
                  className="button primary"
                  disabled={!allowed[step + 1]}
                  onClick={() => patch({ step: step + 1 })}
                >
                  {word("next")}
                  <ArrowRight size={18} />
                </button>
              ) : (
                <SaveScenario scenario={scenario} shell={shell} />
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

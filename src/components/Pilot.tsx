import { useState } from "react";
import { ArrowRight, ArrowLeft, Download } from "lucide-react";
import { compareJobs, coverBreak, firstJobExample } from "../transition";
import "./pilot.css";

type Arm = "summary" | "interactive";
type RecordRow = {
  arm: Arm;
  before: number;
  after: number;
  days: boolean;
  months: boolean;
  action: boolean;
};
const example = compareJobs(firstJobExample)!;
const gap = coverBreak(firstJobExample.last, firstJobExample.first)!;
const questions = [
  {
    title: "How many days fall between Ravi’s two workplace covers?",
    answers: ["9 days", "10 days", "11 days", "Unsure"],
    key: 1,
  },
  {
    title:
      "If Ravi died on 5 September, how many full months could savings alone fund?",
    answers: ["1 month", "2 months", "3 months", "Unsure"],
    key: 2,
  },
  {
    title: "What should you check to find your own cover dates?",
    answers: [
      "Your group life certificate and written confirmation from HR or the insurer",
      "The day the first salary lands",
      "The dates on your office ID card",
      "Unsure",
    ],
    key: 0,
  },
];
const relevance =
  "How relevant is life insurance to you at this stage of your career?";
const scale = ["1 · Not at all", "2", "3", "4", "5 · Very"];
function Options({
  title,
  answers,
  value,
  choose,
}: {
  title: string;
  answers: string[];
  value: number;
  choose: (k: number) => void;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {answers.map((v, k) => (
        <label key={k}>
          <input
            type="radio"
            name={title}
            checked={k === value}
            onChange={() => choose(k)}
          />
          {v}
        </label>
      ))}
    </fieldset>
  );
}

function Example({ arm }: { arm: Arm }) {
  const [atWork, setAtWork] = useState(true);
  const result = atWork ? example.before : example.between;
  return (
    <>
      <h1>Asha is switching jobs.</h1>
      <p>
        She’s 23. Her group life cover of ₹2 lakh ends after 31 May. New cover
        of ₹3 lakh starts on 15 June. Her family has ₹40,000 in savings and she
        has no separate life policy.
      </p>
      <p>
        Her family relies on ₹7,000 a month for household costs for two years
        and ₹3,000 a month for education for one year. Assume any eligible death
        benefit is paid in full.
      </p>
      {arm === "interactive" && (
        <div className="pilot-demo">
          <h2>{gap.days} days between covers</h2>
          <p>
            If Asha died during the selected period, how long could her family
            pay these bills?
          </p>
          <div className="job-toggle">
            {[true, false].map((b) => (
              <button
                key={+b}
                aria-pressed={atWork === b}
                onClick={() => setAtWork(b)}
              >
                {b ? "Current job" : "Between jobs"}
              </button>
            ))}
          </div>
          <strong aria-live="polite">
            {result.funded} of {result.horizon} months funded
          </strong>
          <div className="job-bars">
            {result.ledger.map((r, i) => (
              <i key={i} className={r.left >= 0 ? "filled" : ""} />
            ))}
          </div>
        </div>
      )}
      <p>
        In this fictional example, workplace life benefits apply only during the
        stated cover dates. Check the group life certificate and ask HR or the
        insurer for written confirmation. Job dates can differ from cover dates.
      </p>
    </>
  );
}

function exportRows(rows: RecordRow[]) {
  const data =
    [
      "explanation,relevance_before,relevance_after,days_correct,months_correct,verification_correct,all_correct",
      ...rows.map((r) =>
        [
          r.arm,
          r.before,
          r.after,
          +r.days,
          +r.months,
          +r.action,
          +(r.days && r.months && r.action),
        ].join(","),
      ),
    ].join("\r\n") + "\r\n";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([data], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "saath-comprehension.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export function Pilot() {
  const [rows, record] = useState<RecordRow[]>([]);
  const [step, setStep] = useState<"host" | "start" | "read" | "quiz" | "done">(
    "host",
  );
  const [arm, assign] = useState<Arm>("summary");
  const [before, rate] = useState(-1),
    [answers, answer] = useState([-1, -1, -1, -1]);
  function go(to: typeof step) {
    setStep(to);
    window.scrollTo(0, 0);
  }
  function clear() {
    rate(-1);
    answer([-1, -1, -1, -1]);
  }
  function finish() {
    if (before < 0 || answers.includes(-1)) return;
    const [days, months, action] = questions.map(
      (q, i) => q.key === answers[i],
    );
    record([
      ...rows,
      { arm, before: before + 1, after: answers[3] + 1, days, months, action },
    ]);
    clear();
    go("done");
  }
  return (
    <main className="job-page pilot">
      <div className="pilot-top">
        <span className="brand">
          <img width={38} height={38} alt="" src="/saath.svg" />
          Saath
        </span>
        <span>Understanding life cover</span>
      </div>
      <section className="card">
        {step === "host" && (
          <>
            <span className="eyebrow">Facilitator view · English</span>
            <h1>Can people spot the gap?</h1>
            <p>
              Invite one adult at a time to compare a plain benefits summary
              with a version that adds an interactive example. Each person sees
              one randomly assigned version, then answers the same three
              questions about a different household.
            </p>
            <div className="pilot-actions">
              <button className="button primary" onClick={() => go("start")}>
                Start a session <ArrowRight size={16} />
              </button>
              <button
                className="button secondary"
                disabled={!rows.length}
                onClick={() => exportRows(rows)}
              >
                <Download size={15} /> Export results
              </button>
            </div>
            <h2>
              {rows.length} completed{" "}
              {rows.length === 1 ? "session" : "sessions"}
            </h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>All 3 correct</th>
                    <th>Relevance change</th>
                  </tr>
                </thead>
                <tbody>
                  {(["summary", "interactive"] as const).map((a) => {
                    const seen = rows.filter((r) => r.arm === a);
                    const correct = seen.filter(
                      (r) => r.days && r.months && r.action,
                    ).length;
                    return (
                      <tr key={a}>
                        <td>{a === "summary" ? "Summary" : "Interactive"}</td>
                        <td>
                          {seen.length ? correct + " / " + seen.length : "—"}
                        </td>
                        <td>
                          {seen.length
                            ? (
                                seen.reduce(
                                  (s, r) => s + r.after - r.before,
                                  0,
                                ) / seen.length
                              ).toFixed(2) + " pts"
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="pilot-small">
              Relevance change is the mean difference on a 1–5 scale. Results
              are descriptive. They do not measure renewals, purchases or policy
              lapses. Participants complete one session each. Log withdrawals
              separately without identifying details.
            </p>
            <p className="pilot-small">
              Responses stay in this tab until you leave or refresh. Export
              before leaving to keep a copy. Use separate sessions for rehearsal
              and actual participants.
            </p>
            <a href="#switch" className="text-link">
              <ArrowLeft size={15} /> Return to job switch check
            </a>
          </>
        )}
        {step === "start" && (
          <>
            <h1>What does life cover mean to you?</h1>
            <p>
              Read a short fictional example, answer three questions and rate
              how relevant life insurance feels. We ask for no names, policy
              details or financial information.
            </p>
            <p>
              The facilitator can download the version you saw, two ratings and
              which answers were correct. This is voluntary. You may stop before
              submitting.
            </p>
            <Options
              title={relevance}
              answers={scale}
              value={before}
              choose={rate}
            />
            <button
              disabled={before < 0}
              className="button primary"
              onClick={() => {
                assign(
                  crypto.getRandomValues(new Uint8Array(1))[0] < 128
                    ? "summary"
                    : "interactive",
                );
                go("read");
              }}
            >
              I’m 18 or older and agree to take part
            </button>
          </>
        )}
        {step === "read" && (
          <>
            <Example arm={arm} />
            <button className="button primary" onClick={() => go("quiz")}>
              Try a different example <ArrowRight size={16} />
            </button>
          </>
        )}
        {step === "quiz" && (
          <>
            <h1>Now consider Ravi.</h1>
            <p>
              Ravi’s current workplace life cover includes 31 August and ends
              that night. His new cover begins on 11 September. His family can
              use ₹27,000 of savings and needs ₹9,000 each month. He has no
              separate policy.
            </p>
            {[...questions, { title: relevance, answers: scale }].map(
              (q, i) => (
                <Options
                  key={i}
                  title={q.title}
                  answers={q.answers}
                  value={answers[i]}
                  choose={(k) =>
                    answer(answers.map((v, j) => (i === j ? k : v)))
                  }
                />
              ),
            )}
            <button
              className="button primary"
              disabled={answers.includes(-1)}
              onClick={finish}
            >
              Submit answers
            </button>
          </>
        )}
        {step === "done" && (
          <>
            <h1>Thank you.</h1>
            <p>
              Ravi has 10 days between workplace covers, from 1 to 10 September.
              His family’s ₹27,000 funds three full months at ₹9,000 per month.
            </p>
            <p>
              When you change jobs, check the certificate and ask HR or your
              insurer for the actual dates in writing.
            </p>
            <button className="button primary" onClick={() => go("host")}>
              Return device to facilitator
            </button>
          </>
        )}
        {step !== "host" && step !== "done" && (
          <button
            className="text-link"
            onClick={() => {
              clear();
              go("host");
            }}
          >
            Stop without submitting
          </button>
        )}
      </section>
    </main>
  );
}

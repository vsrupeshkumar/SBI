import { ReserveSchedule } from "./ReserveSchedule";
import { useState } from "react";
import { Activity, Download } from "lucide-react";
import { months, type Profile } from "../domain";
import { stressTest, stressTestCsv } from "../resilience";
import { rupees } from "../format";
import "./resilience.css";

export function Resilience({ profile }: { profile: Profile }) {
  const [drop, setDrop] = useState(40);
  const [window, setWindow] = useState<number | null>(null);
  const test = stressTest(profile, drop);
  const selected = test.scenarios[window ?? test.worst.start];
  function download() {
    const blob = new Blob([stressTestCsv(test, drop, profile)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "saath-stress-test.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  return (
    <section
      className="card resilience"
      id="resilience"
      aria-labelledby="resilience-title"
    >
      <div className="section-title">
        <div>
          <span className="eyebrow">
            <Activity size={15} /> Year-round planning
          </span>
          <h2 id="resilience-title">
            How much reserve would protect your premiums?
          </h2>
        </div>
        {profile.premium > 0 && (
          <button className="button secondary" onClick={download}>
            <Download size={16} /> Export stress test
          </button>
        )}
      </div>
      {profile.premium === 0 ? (
        <p>Add a monthly premium to run this test.</p>
      ) : (
        <>
          <p>
            Test the same income drop in every consecutive three-month window
            from January to December.
          </p>
          <div className="resilience-controls">
            <label htmlFor="resilience-drop">Income drop</label>
            <select
              id="resilience-drop"
              value={drop}
              onChange={(e) => {
                setDrop(+e.target.value);
                setWindow(null);
              }}
            >
              {[20, 40, 60, 80, 100].map((n) => (
                <option key={n} value={n}>
                  {n}% lower
                </option>
              ))}
            </select>
          </div>
          <div className="resilience-metrics" aria-live="polite">
            <div>
              <span>Opening reserve for all 10 windows</span>
              <strong>{rupees(test.worst.minimumReserve)}</strong>
              <small>
                {test.topUp
                  ? rupees(test.topUp) + " above your current reserve"
                  : "Within your current reserve"}
              </small>
            </div>
            <div>
              <span>Original savings rule</span>
              <strong>{test.fixedPasses} / 10</strong>
              <small>Windows fully funded with your current reserve</small>
            </div>
            <div>
              <span>Adaptive savings rule</span>
              <strong>{test.adaptivePasses} / 10</strong>
              <small>Windows fully funded with your current reserve</small>
            </div>
          </div>
          <p className="resilience-comparison">
            At this income drop, the original savings rule needs{" "}
            {rupees(test.originalReserve)} at the start of the year to cover all
            ten windows.
          </p>
          <div className="resilience-windows" aria-label="Income shock windows">
            {test.scenarios.map((s) => (
              <button
                key={s.start}
                aria-pressed={s.start === selected.start}
                onClick={() => setWindow(s.start)}
              >
                <span>{s.window}</span>
                <small>{rupees(s.minimumReserve)} reserve</small>
              </button>
            ))}
          </div>
          <div className="resilience-detail" aria-live="polite">
            <h3>{selected.window}</h3>
            <p>
              {selected.minimumReserve
                ? months[selected.bindingMonth] +
                  " sets the minimum reserve at " +
                  rupees(selected.minimumReserve) +
                  "."
                : "Savings capacity covers every deadline with no opening reserve."}{" "}
              At your current reserve, the original plan has a{" "}
              {rupees(selected.fixed.shortfall)} gap and the adaptive rule has a{" "}
              {rupees(selected.adaptive.shortfall)} gap.
            </p>
            {selected.accelerated > 0 && (
              <p>
                The adaptive rule can set aside up to{" "}
                {rupees(selected.accelerated)} more in a single month than your
                original targets.
              </p>
            )}
          </div>
          <ReserveSchedule
            profile={profile}
            test={test}
            scenarioIndex={selected.start}
            drop={drop}
          />
          <details>
            <summary>How the reserve is calculated</summary>
            <p>
              At each deadline, subtract total savings capacity to date from
              total premiums due. The largest positive deficit sets the opening
              reserve needed for that scenario. The adaptive rule saves up to
              20% of income left after expenses, capped by what remains to fund
              for the year. It uses each month’s available surplus as it
              arrives. These ten scenarios are planning assumptions and carry no
              probability estimate.
            </p>
          </details>
        </>
      )}
    </section>
  );
}

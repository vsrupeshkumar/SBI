import { useState } from "react";
import { Download } from "lucide-react";
import { months, type Profile } from "../domain";
import {
  buildSavingsSchedule,
  savingsScheduleCsv,
  reserveForMonthlyCap,
  type stressTest,
} from "../resilience";
import { rupees } from "../format";

export function ReserveSchedule({
  profile,
  test,
  scenarioIndex,
  drop,
}: {
  profile: Profile;
  test: ReturnType<typeof stressTest>;
  scenarioIndex: number;
  drop: number;
}) {
  const [choice, setChoice] = useState<
    "minimum" | "half" | "reserve" | "custom"
  >("minimum");
  const [draft, setDraft] = useState("");
  const maxLimit = profile.premium * 12;
  const lowerLimit = Math.floor(profile.premium / 2);
  const requested =
    choice === "half" ? lowerLimit : choice === "reserve" ? 0 : Number(draft);
  const invalid =
    choice === "custom" &&
    (draft === "" ||
      !Number.isSafeInteger(requested) ||
      requested < 0 ||
      requested > maxLimit);
  const schedule = buildSavingsSchedule(
    profile,
    test,
    scenarioIndex,
    choice === "minimum" || invalid ? undefined : requested,
  );
  const presets = [
    {
      label: "Lowest reserve needed",
      id: "minimum",
      reserve: test.worst.minimumReserve,
    },
    {
      label: "Half a premium per month",
      id: "half",
      reserve: reserveForMonthlyCap(test, profile.premium, lowerLimit)
        .minimumReserve,
    },
    { label: "Reserve only", id: "reserve", reserve: maxLimit },
  ] as const;
  const window = test.scenarios[scenarioIndex].window;

  function download() {
    const blob = new Blob([savingsScheduleCsv(drop, window, schedule)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "saath-savings-schedule.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  return (
    <details className="reserve-schedule">
      <summary>Preview monthly savings schedule</summary>
      <div className="schedule-body">
        <div className="section-title">
          <h3>{window} savings schedule</h3>
          <button
            className="button secondary"
            onClick={download}
            disabled={invalid}
          >
            <Download size={16} /> Export schedule
          </button>
        </div>
        <fieldset className="reserve-options">
          <legend>Choose how to fund the plan</legend>
          <div className="reserve-presets">
            {presets.map(({ label, id, reserve }) => (
              <label key={label}>
                <input
                  type="radio"
                  name="reserve-option"
                  checked={choice === id}
                  onChange={() => setChoice(id)}
                />
                <span>
                  {label}
                  <small>{rupees(reserve)} opening reserve</small>
                </span>
              </label>
            ))}
          </div>
          <div className="reserve-limit">
            <label htmlFor="reserve-savings-limit">Monthly savings limit</label>
            <div>
              <span aria-hidden="true">₹</span>
              <input
                id="reserve-savings-limit"
                type="number"
                min={0}
                max={maxLimit}
                step={1}
                inputMode="numeric"
                value={choice === "custom" ? draft : schedule.monthlyCap}
                aria-invalid={invalid}
                aria-describedby={invalid ? "reserve-limit-error" : undefined}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setChoice("custom");
                }}
              />
            </div>
          </div>
        </fieldset>
        {invalid ? (
          <p id="reserve-limit-error" role="alert">
            Enter a whole rupee amount from ₹0 to {rupees(maxLimit)}.
          </p>
        ) : (
          <>
            <div className="reserve-figures" aria-live="polite">
              <div>
                <span>Minimum opening reserve</span>
                <strong>{rupees(schedule.minimumReserve)}</strong>
              </div>
              <div>
                <span>Extra reserve to set aside</span>
                <strong>
                  {rupees(
                    Math.max(0, schedule.minimumReserve - profile.reserve),
                  )}
                </strong>
              </div>
              <div>
                <span>With your current reserve</span>
                <strong>{schedule.currentPasses} / 10 windows</strong>
              </div>
            </div>
            <p>
              Start the year with{" "}
              <strong>{rupees(schedule.openingReserve)}</strong>. Then set aside
              up to <strong>{rupees(schedule.monthlyCap)} a month</strong>,
              within the savings capacity available after expenses.
              {schedule.minimumReserve > 0 && (
                <>
                  {" "}
                  The reserve requirement comes from the{" "}
                  {months[schedule.bindingMonth]} deadline during a{" "}
                  {schedule.bindingWindow} income drop.
                </>
              )}
            </p>
            <p>
              With the same starting reserve, the original plan leaves{" "}
              <strong>{rupees(schedule.originalGap)}</strong> unfunded in{" "}
              {window}. The revised schedule covers every modeled deadline in
              this window.
            </p>
            <div className="schedule-table">
              <table
                aria-label={window + " comparison of monthly contributions"}
              >
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">Original savings</th>
                    <th scope="col">Revised savings</th>
                    <th scope="col">Revised closing reserve</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.rows.map((row) => (
                    <tr key={row.month}>
                      <th scope="row">{row.month}</th>
                      <td>{rupees(row.original)}</td>
                      <td>
                        <strong>{rupees(row.deposit)}</strong>
                      </td>
                      <td>{rupees(row.closingReserve)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="schedule-note">
              The rows show the selected income scenario. Actual monthly
              contributions depend on income, expenses, and the available
              premium reserve.
            </p>
          </>
        )}
      </div>
    </details>
  );
}

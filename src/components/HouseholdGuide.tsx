import { useState } from "react";
import { ArrowRight, BriefcaseBusiness } from "lucide-react";
import type { Profile } from "../domain";
import { ownValues } from "../transition";
import { readLanguage } from "../guide";
import { rupees } from "../format";
import type { Scenario } from "./SaveScenario";
import "./household-guide.css";

export function HouseholdGuide({
  profile,
  start,
  edit,
}: {
  profile: Profile;
  start: (s: Scenario) => void;
  edit: () => void;
}) {
  const [include, setInclude] = useState(false);
  const months = Math.min(120, profile.supportYears * 12);
  function launch() {
    const language = readLanguage();
    start({
      sample: false,
      hi: language === "hi",
      goal: 6,
      stage: "between",
      preview: null,
      guide: { language, step: 0, meanings: true, monthly: "" },
      v: {
        ...ownValues,
        household: String(profile.expenses),
        householdMonths: months,
        savings: include ? String(profile.savings) : "0",
      },
    });
  }
  return (
    <details className="household-guide">
      <summary>
        <BriefcaseBusiness size={19} />
        Use household figures in a job change check
      </summary>
      {profile.example ? (
        <>
          <p>
            This household is an example. Save your own figures first to start a
            personal check.
          </p>
          <button className="text-link" onClick={edit}>
            Enter my household figures <ArrowRight size={16} />
          </button>
        </>
      ) : (
        <>
          <p>
            Start with {rupees(profile.expenses)} in monthly expenses for{" "}
            {months} months
            {profile.supportYears > 10
              ? " (the calculator’s 10-year limit)"
              : ""}
            . You can adjust this in Family bills.
          </p>
          {profile.savings > 0 && (
            <label>
              <input
                type="checkbox"
                checked={include}
                onChange={(e) => setInclude(e.target.checked)}
              />
              Include {rupees(profile.savings)} in savings available to my
              family
            </label>
          )}
          <p>
            Only include savings your family can access. The premium reserve
            stays separate. Check cover dates and benefits with HR, then enter
            them in the guide. The copy stays in this tab until you leave or
            save a file.
          </p>
          <button className="button primary" onClick={launch}>
            Start with these figures <ArrowRight size={16} />
          </button>
        </>
      )}
    </details>
  );
}

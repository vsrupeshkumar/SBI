import { useState } from "react";
import { analyse, type Profile } from "../domain";
import { compact, rupees } from "../format";

export function Support({ profile }: { profile: Profile }) {
  const [years, setYears] = useState(profile.supportYears);
  const { needed, gap } = analyse({ ...profile, supportYears: years });
  return (
    <section className="card support">
      <div className="support-art">
        <img src="/family-home.webp" alt="" width="1536" height="1024" />
      </div>
      <div className="support-content">
        <span className="eyebrow">Life cover</span>
        <h2>Family support estimate</h2>
        <div className="years">
          <label htmlFor="years">Years of support</label>
          <b>
            {years} {years === 1 ? "year" : "years"}
          </b>
        </div>
        <input
          type="range"
          id="years"
          min={1}
          max={40}
          step="1"
          value={years}
          onChange={(e) => setYears(+e.target.value)}
          style={
            {
              "--amount": (100 * (years - 1)) / 39 + "%",
            } as React.CSSProperties
          }
        />
        <div className="support-results" aria-live="polite">
          <div>
            <span>Estimated need</span>
            <b>{compact(needed)}</b>
          </div>
          <div>
            <span>Life cover entered</span>
            <b>{compact(profile.cover)}</b>
          </div>
          <div>
            <span>Estimated gap</span>
            <b className={gap ? "gap" : "positive"}>{rupees(gap)}</b>
          </div>
        </div>
        {years !== profile.supportYears && (
          <button
            className="text-link"
            onClick={() => setYears(profile.supportYears)}
          >
            Reset to saved estimate
          </button>
        )}
        <details>
          <summary>How we estimate support</summary>
          <p>
            {rupees(profile.expenses)} monthly expenses × 12 × {years} years,
            plus {rupees(profile.debt)} debt, less {rupees(profile.savings)}{" "}
            available savings. This illustration excludes inflation, returns,
            taxes and underwriting. Review your needs with a qualified adviser.
          </p>
        </details>
        <p className="support-note">
          This preview leaves your household and export unchanged.
        </p>
      </div>
    </section>
  );
}

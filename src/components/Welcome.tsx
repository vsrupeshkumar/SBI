import { cloud, hosted } from "../pages";
import { LockKeyhole, CircleCheck } from "lucide-react";
import "./welcome.css";
export const logout = "/signout-with-chatgpt?return_to=/";
export function Welcome({ begin }: { begin?: () => void }) {
  return (
    <main className="welcome container">
      <div className="brand">
        <img width={40} alt="" src="/saath.svg" />
        Saath
      </div>
      <section>
        <div>
          <span className="eyebrow">
            {begin ? "Signed in · First visit" : "Personal premium planner"}
          </span>
          <h1>
            {begin ? "Let’s build your plan." : "Make room for every premium."}
          </h1>
          <p>
            {begin
              ? "Start with a nickname and estimates. Your plan will be saved to your account when you finish all three steps."
              : "See which months might be tight, plan what to set aside and pick up where you left off on any device."}
          </p>
          <ol>
            {[
              "Household and expenses",
              "Monthly income",
              "Policy and reserve",
            ].map((v, i) => (
              <li key={v}>
                <span>{i + 1}</span>
                {v}
              </li>
            ))}
          </ol>
          {begin ? (
            <button className="button primary" onClick={begin}>
              Start my plan
            </button>
          ) : (
            <a
              className="button primary"
              target="_top"
              href={(cloud ? "" : hosted) + "/signin-with-chatgpt?return_to=/"}
            >
              <LockKeyhole size={17} />
              Log in with ChatGPT
            </a>
          )}
          <small>
            Use estimates only. Leave out policy numbers and account details.
          </small>
          <nav>
            {begin ? (
              <a target="_top" href={logout}>
                Log out
              </a>
            ) : (
              <a
                href={
                  cloud
                    ? "https://vsrupeshkumar.github.io/SBI/?demo=1#overview"
                    : "?demo=1#overview"
                }
              >
                Explore sample plan
              </a>
            )}
            <a href="#switch">Job switch check</a>
            <a
              href={
                begin
                  ? "#pilot"
                  : (cloud ? "" : hosted) +
                    "/signin-with-chatgpt?return_to=/%3Fstudy=1"
              }
            >
              Participant study
            </a>
          </nav>
        </div>
        <img className="welcome-img" src="/family-home.webp" alt="" />
      </section>
    </main>
  );
}
export function Progress({ steps }: { steps: boolean[] }) {
  const n = steps.filter(Boolean).length;
  return (
    <section className="plan-progress">
      <b>
        Your progress · {n} of {steps.length}
      </b>
      {["Plan saved", "First premium entry", "Family checklist"].map((v, i) => (
        <a key={v} href={["#overview", "#track", "#family"][i]}>
          <CircleCheck size={17} fill={steps[i] ? "#c2f2dd" : "none"} />
          {v}
          {steps[i] ? " ✓" : ""}
        </a>
      ))}
    </section>
  );
}

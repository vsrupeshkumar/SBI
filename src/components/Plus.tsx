import { useState } from "react";
import { features, type Preference } from "../plus";
import { rupees } from "../format";
import "./plus.css";

export function Plus() {
  const [choice, choose] = useState<Preference | null>(null);
  const [draft, edit] = useState<Partial<Preference>>({});
  const [busy, wait] = useState(false);
  const [status, message] = useState("");
  const [loaded, ready] = useState(false);
  async function sync(method: "GET" | "POST" | "DELETE") {
    wait(true);
    message("");
    try {
      const res = await fetch("/api/plus", {
        method,
        headers: { "X-Saath-Request": "1", "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify(draft) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      choose(data.choice);
      edit(data.choice ?? {});
      ready(true);
      if (method !== "GET")
        message(
          method === "POST"
            ? "Preference saved. No charge has been made."
            : "Your response has been removed.",
        );
    } catch {
      message("Could not confirm your preference. Please retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="plus"
      onToggle={(e) => {
        if (e.currentTarget.open && !loaded && !busy) void sync("GET");
      }}
    >
      <summary>
        Help shape Saath Plus <span>Optional survey</span>
      </summary>
      <p>
        Which proposed feature would you use most? The current planner stays
        free. This survey does not start a subscription.
      </p>
      {loaded ? (
        <fieldset disabled={busy}>
          <legend>Choose one feature</legend>
          {Object.entries(features).map(([key, value]) => (
            <label key={key}>
              <input
                type="radio"
                name="plus-feature"
                checked={draft.feature === key}
                onChange={() => {
                  message("");
                  edit({ ...draft, feature: key as Preference["feature"] });
                }}
              />
              {value}
            </label>
          ))}
          <b>What would you consider paying per month?</b>
          <div className="plus-prices">
            {([0, 99, 199, 299] as const).map((price) => (
              <button
                key={price}
                aria-pressed={draft.price === price}
                onClick={() => {
                  message("");
                  edit({ ...draft, price });
                }}
              >
                {price ? rupees(price) : "Free only"}
              </button>
            ))}
          </div>
          <small>
            Saving links these two answers to your account for product research.
            You can change or remove them here. No household amounts are
            included.
          </small>
          <div className="plus-prices">
            <button
              className="button primary"
              disabled={
                !draft.feature ||
                draft.price === undefined ||
                (choice?.price === draft.price &&
                  choice?.feature === draft.feature)
              }
              onClick={() => sync("POST")}
            >
              {choice ? "Update response" : "Save response"}
            </button>
            {choice && (
              <button className="text-link" onClick={() => sync("DELETE")}>
                Remove response
              </button>
            )}
          </div>
        </fieldset>
      ) : (
        !busy && (
          <button className="text-link" onClick={() => sync("GET")}>
            Retry
          </button>
        )
      )}
      <div role="status">{busy ? "Checking your preference…" : status}</div>
    </details>
  );
}

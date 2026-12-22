import type { GuideState } from "../guide";
import strings from "../guide-strings.json";
import { useState } from "react";
import { FileDown } from "lucide-react";
import type { Stage, SwitchValues } from "../transition";

export type Scenario = {
  v: SwitchValues;
  sample: boolean;
  hi: boolean;
  goal: number;
  preview: number | null;
  stage: Stage;
  guide?: GuideState;
};

// Rebuild from the clean shell each time, excluding other drafts, rendered
// inputs, browser extensions and any previously embedded scenario.
export function SaveScenario({
  scenario,
  shell,
}: {
  scenario: Scenario;
  shell?: string;
}) {
  const [state, setState] = useState<"ready" | "busy" | "failed">("ready");
  const { hi } = scenario;
  async function save() {
    setState("busy");
    try {
      let source = shell;
      if (!source) {
        const response = await fetch(
          import.meta.env.MODE === "cloud"
            ? "https://vsrupeshkumar.github.io/SBI/Saath-offline.html"
            : "/Saath-offline.html",
          {
            cache: "no-store",
            redirect: "error",
          },
        );
        if (!response.ok) throw new Error("Offline build unavailable");
        source = await response.text();
      }
      const marker =
        '<script type="application/json" id="saath-data"></script>';
      if (!source.includes(marker)) throw new Error("Invalid calculator build");
      // Prevent HTML end tags and replacement patterns in user-entered bill names.
      const data = JSON.stringify(scenario).replaceAll("<", "\\u003c");
      const html = source.replace(marker, () =>
        marker.replace("</script>", () => data + "</script>"),
      );
      const url = URL.createObjectURL(
        new Blob([html], { type: "text/html;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "Saath-scenario.html";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setState("ready");
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <button
        className="button secondary"
        disabled={state === "busy"}
        onClick={save}
      >
        <FileDown size={16} />
        {scenario.guide
          ? state === "busy"
            ? "…"
            : strings[scenario.guide.language].save
          : state === "busy"
            ? hi
              ? "तैयार हो रहा है…"
              : "Preparing…"
            : hi
              ? "संपादन योग्य प्रति सहेजें"
              : "Save editable copy"}
      </button>
      {state === "failed" && (
        <p role="alert">
          {scenario.guide
            ? strings[scenario.guide.language].failed
            : hi
              ? "प्रति नहीं बनी। कनेक्शन जाँचें और फिर प्रयास करें।"
              : "Couldn’t prepare the calculator. Check your connection and try again."}
        </p>
      )}
    </>
  );
}

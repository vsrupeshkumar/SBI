import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./style.css";
import { JobSwitch } from "./components/JobSwitch";
import type { Scenario } from "./components/SaveScenario";

const data = document.getElementById("saath-data")!;
const initial: Scenario | undefined = data.textContent
  ? JSON.parse(data.textContent)
  : undefined;
data.textContent = "";
// Limit the next download to the packaged resources rather than serializing
// the active page, which may include personal inputs in either workspace.
const shell =
  '<!doctype html><html lang="en-IN"><head>' +
  Array.from(document.head.querySelectorAll("meta,title,style#saath-style"))
    .map((node) => node.outerHTML)
    .join("\n") +
  '</head><body><div id="root"></div>' +
  document.getElementById("saath-licenses")!.outerHTML +
  data.outerHTML +
  document.getElementById("saath-app")!.outerHTML +
  "</body></html>";
createRoot(document.getElementById("root")!).render(
  <JobSwitch offline initial={initial} shell={shell} />,
);

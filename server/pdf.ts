import { execFile } from "node:child_process";
import { resolve } from "node:path";
import {
  periodLabel,
  type DipPeriod,
  analyse,
  checklistLabels,
  type Profile,
} from "../src/domain.js";
let running = 0;

export function planPdf(
  profile: Profile,
  shock: number,
  prepare: boolean,
  period: DipPeriod,
): Promise<Buffer> {
  const plan = analyse(profile, shock, prepare, period);
  // Only send the figures needed for the sheet. No identifiers or temporary files.
  const { checklist, cover, premium, reserve } = profile;
  const data = JSON.stringify({
    plan,
    checklist,
    checklistLabels,
    cover,
    premium,
    reserve,
    shock,
    period: periodLabel(period),
    example: profile.example,
  });
  return new Promise((resolveFile, reject) => {
    if (running >= 3) {
      reject(new Error("PDF service busy"));
      return;
    }
    running++;
    const child = execFile(
      "python3",
      [resolve("server/plan.py")],
      {
        timeout: 10000,
        maxBuffer: 2 * 1024 * 1024,
        encoding: "buffer",
        env: { PATH: process.env.PATH, PYTHONIOENCODING: "utf-8" },
      },
      (error, stdout) => {
        running--;
        if (error || !stdout.subarray(0, 5).equals(Buffer.from("%PDF-")))
          reject(error ?? new Error("PDF creation failed"));
        else resolveFile(stdout);
      },
    );
    child.stdin?.on("error", reject);
    child.stdin?.end(data);
  });
}

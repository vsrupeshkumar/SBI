import {
  jobStages,
  type JobPlans,
  type Stage,
  type coverBreak,
  type SwitchValues,
} from "./transition";

// A benefit delayed by N cycles arrives just before bill N+1. Every prefix
// must stay solvent. The deepest deficit is the minimum added opening cash.
export function stressModel(
  v: SwitchValues,
  plans: JobPlans,
  range: ReturnType<typeof coverBreak>,
  months: number,
  preview = 0,
) {
  if (
    !Number.isInteger(months) ||
    months < 1 ||
    months > plans.before.horizon ||
    !Number.isSafeInteger(preview) ||
    preview < 0
  )
    throw new RangeError("Invalid stress scenario");
  const cash = Number(v.savings) + preview,
    personal = Number(v.personal);
  let total = 0;
  const expenses = plans.before.ledger
    .slice(0, months)
    .map((r) => (total += r.due));
  const stages = jobStages(range);
  function evaluate(stage: Stage, p: number, w: number) {
    if (
      ![p, w].every((n) => Number.isInteger(n) && n >= 0 && n <= 12) ||
      !stages.includes(stage)
    )
      throw new RangeError("Invalid delay or job stage");
    const work =
      stage === "between" ? 0 : Number(stage === "before" ? v.current : v.next);
    const uncovered = Math.max(0, total - cash - personal - work);
    let extra = 0,
      first: number | null = null,
      peak: number | null = null;
    for (let i = 0; i < months; i++) {
      const gap =
        expenses[i] - cash - (i >= p ? personal : 0) - (i >= w ? work : 0);
      if (gap > extra) {
        first ??= i + 1;
        peak = i + 1;
        extra = gap;
      }
    }
    return {
      stage,
      p,
      w,
      extra,
      uncovered,
      bridge: extra - uncovered,
      first,
      peak,
    };
  }
  const current = stages.map((stage) =>
    evaluate(stage, v.personalWait, v.workWait),
  );
  const extra = Math.max(...current.map((r) => r.extra)),
    uncovered = Math.max(...current.map((r) => r.uncovered));
  const first = Math.min(...current.map((r) => r.first ?? Infinity));
  return {
    preview,
    hypothetical: range === null,
    personal,
    work: { before: Number(v.current), between: 0, after: Number(v.next) },
    stages,
    evaluate,
    current,
    extra,
    uncovered,
    bridge: extra - uncovered,
    first: Number.isFinite(first) ? first : null,
    months,
    total,
  };
}

export function delayTable(
  model: ReturnType<typeof stressModel>,
  stage: Stage,
) {
  // Later delays are equivalent once no benefit is received within the selected period.
  const end = Math.min(12, model.months);
  const axis = (enabled: boolean) =>
    Array.from({ length: enabled ? end + 1 : 1 }, (_, i) => i);
  const p = axis(model.personal > 0);
  const w = axis(model.work[stage] > 0);
  const rows = p.map((i) => w.map((j) => model.evaluate(stage, i, j)));
  return { p, w, rows, highest: rows.at(-1)!.at(-1)!.extra };
}

export function stressCsv(model: ReturnType<typeof stressModel>) {
  const lines = [
    "stage,months,personal_wait,work_wait,first_missed_month,peak_month,extra_inr,temporary_inr,uncovered_inr,preview_extra_inr,hypothetical_gap",
  ];
  for (const stage of model.stages)
    for (let p = 0; p <= 12; p++)
      for (let w = 0; w <= 12; w++) {
        const r = model.evaluate(stage, p, w);
        lines.push(
          [
            stage,
            model.months,
            p,
            w,
            r.first,
            r.peak,
            r.extra,
            r.bridge,
            r.uncovered,
            model.preview,
            Number(stage === "between" && model.hypothetical),
          ].join(","),
        );
      }
  return lines.join("\r\n") + "\r\n";
}

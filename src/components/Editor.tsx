import { cloud, pages } from "../pages";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
  Wallet,
  X,
  Copy,
} from "lucide-react";
import { months, profileSchema, type Profile } from "../domain";
import { rupees } from "../format";

const steps = [
  {
    label: "Household",
    title: "Household details",
    description:
      "Use a nickname and estimates. Leave out account numbers and personal documents.",
  },
  {
    label: "Income",
    title: "Monthly income",
    description: "Estimate your take-home income for each month of the year.",
  },
  {
    label: "Life insurance",
    title: "Policy and reserve",
    description:
      "Use the monthly amount and sum assured listed in your policy.",
  },
];
export function Editor({
  profile,
  busy,
  error,
  onClose,
  onSave,
}: {
  profile: Profile;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSave: (p: Profile) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Profile>(structuredClone(profile)),
    [step, setStep] = useState(0),
    [validation, setValidation] = useState(""),
    [confirmClose, setConfirmClose] = useState(false);
  const ref = useRef<HTMLDialogElement>(null),
    heading = useRef<HTMLHeadingElement>(null),
    form = useRef<HTMLFormElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);
  const close = () => {
    if (busy) return;
    if (dirty) setConfirmClose(true);
    else onClose();
  };
  useEffect(() => {
    ref.current?.showModal();
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);
  useEffect(() => {
    heading.current?.focus();
  }, [step]);
  const field = (key: keyof Profile, label: string, hint?: string) => (
    <label className="field">
      {label}
      <input
        required
        type={key === "name" || key === "city" ? "text" : "number"}
        inputMode={key === "name" || key === "city" ? "text" : "numeric"}
        min={key === "supportYears" ? 1 : 0}
        max={key === "supportYears" ? 40 : 100000000}
        pattern={key === "name" || key === "city" ? ".*\\S.*" : undefined}
        maxLength={50}
        step="1"
        value={
          typeof draft[key] === "number" && Number.isNaN(draft[key])
            ? ""
            : String(draft[key])
        }
        onChange={(e) => {
          setValidation("");
          setDraft({
            ...draft,
            [key]:
              key === "name" || key === "city"
                ? e.target.value
                : e.target.value === ""
                  ? NaN
                  : +e.target.value,
          });
        }}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
  const advance = () => {
    if (!form.current?.reportValidity()) return;
    setValidation("");
    setStep(step + 1);
  };
  const submit = () => {
    const parsed = profileSchema.safeParse({
      ...draft,
      example: false,
      checklist: profile.example ? Array(5).fill(false) : draft.checklist,
    });
    if (!parsed.success) {
      setValidation(
        "Check the values in your plan. Amounts must be whole rupees, and every field is required.",
      );
      return;
    }
    void onSave(parsed.data);
  };
  return (
    <dialog
      ref={ref}
      className="editor"
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="editor-side">
        <div className="brand">
          <img width={36} src="/saath.svg" alt="" />
          Saath
        </div>
        <div className={"object obj" + [3, 1, 0][step]} />
        <ol className="setup-steps">
          {steps.map((s, i) => (
            <li
              key={s.label}
              className={step === i ? "current" : i < step ? "finished" : ""}
            >
              <span>{i < step ? <Check size={16} /> : i + 1}</span>
              <div>
                {s.label}
                <small>
                  {i < step ? "Ready" : i === step ? "You are here" : "Up next"}
                </small>
              </div>
            </li>
          ))}
        </ol>
        <div className="editor-trust">
          <ShieldCheck size={19} />
          <p>
            {cloud
              ? "Saved to your private plan when you finish."
              : pages
                ? "Saved only in this browser tab. Use sample data."
                : "Saved on the server for this browser session."}
          </p>
        </div>
      </div>
      <form
        ref={form}
        className="editor-body"
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 2) advance();
          else submit();
        }}
      >
        <div className="modal-top">
          <span>
            STEP {step + 1} OF 3 <span>· {steps[step].label}</span>
          </span>
          <button
            type="button"
            className="icon-button"
            onClick={close}
            disabled={busy}
            aria-label="Close editor"
          >
            <X size={21} />
          </button>
        </div>
        {confirmClose ? (
          <div className="discard-panel">
            <h2 id="editor-title">Keep your progress?</h2>
            <p>Your changes are still unsaved.</p>
            <button
              type="button"
              className="button primary"
              onClick={() => setConfirmClose(false)}
            >
              Keep editing
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={onClose}
            >
              Discard changes
            </button>
          </div>
        ) : (
          <>
            <h2 id="editor-title" tabIndex={-1} ref={heading}>
              {steps[step].title}
            </h2>
            <p className="modal-intro">{steps[step].description}</p>
            {step === 0 && (
              <div className="form-grid">
                {field(
                  "name",
                  "Household nickname",
                  "Choose a household nickname",
                )}
                {field("city", "City")}
                {field(
                  "expenses",
                  "Monthly household expenses (₹)",
                  "Essentials before life-insurance premiums",
                )}
                {field(
                  "supportYears",
                  "Years of family support",
                  "Used only for the illustrative cover estimate",
                )}
                {field("debt", "Outstanding debt (₹)")}
                {field(
                  "savings",
                  "Savings for family support (₹)",
                  "Exclude the premium reserve entered in step 3",
                )}
              </div>
            )}
            {step === 1 && (
              <>
                <div className="income-toolbar">
                  <span>
                    <Wallet size={16} />
                    Forecast monthly income · ₹
                  </span>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      if (
                        Number.isFinite(draft.income[0]) &&
                        draft.income[0] >= 0
                      )
                        setDraft({
                          ...draft,
                          income: Array(12).fill(draft.income[0]),
                        });
                    }}
                  >
                    <Copy size={14} />
                    Use January for all months
                  </button>
                </div>
                <div className="income-grid">
                  {months.map((m, i) => (
                    <label key={m} className="field">
                      {m}
                      <input
                        aria-label={`${m} income`}
                        required
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="100000000"
                        step="1"
                        value={
                          Number.isNaN(draft.income[i]) ? "" : draft.income[i]
                        }
                        onChange={(e) => {
                          const income = [...draft.income];
                          income[i] =
                            e.target.value === "" ? NaN : +e.target.value;
                          setDraft({ ...draft, income });
                        }}
                      />
                    </label>
                  ))}
                </div>
                <div className="income-summary">
                  <span>
                    Average monthly income
                    <strong>
                      {rupees(
                        draft.income.reduce(
                          (a, b) => a + (Number.isFinite(b) ? b : 0),
                          0,
                        ) / 12,
                      )}
                    </strong>
                  </span>
                  <p>The plan puts more aside when your income is higher.</p>
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <div className="form-grid protection-fields">
                  {field(
                    "premium",
                    "Monthly life premium (₹)",
                    "The contractual monthly amount",
                  )}
                  {field(
                    "reserve",
                    "Premium reserve already set aside (₹)",
                    "Money earmarked for premiums today",
                  )}
                  {field(
                    "cover",
                    "Current life cover (₹)",
                    "Check your policy for the sum assured",
                  )}
                </div>
                <div className="setup-summary">
                  <ShieldCheck size={22} />
                  <div>
                    <strong>Before you save</strong>
                    <p>
                      {profile.example
                        ? "Saving replaces the sample plan and starts a blank family checklist."
                        : "Your plan will update with these estimates. No money moves."}
                    </p>
                  </div>
                </div>
              </>
            )}
            {(validation || error) && (
              <div className="error" role="alert">
                {validation || error}
              </div>
            )}
            <div className="modal-footer">
              <button
                type="button"
                className="text-link"
                onClick={() => setStep(step - 1)}
                disabled={step === 0 || busy}
              >
                <ArrowLeft size={16} />
                Back
              </button>
              <span className="setup-dots">
                {steps.map((_, i) => (
                  <i key={i} className={i === step ? "active" : ""} />
                ))}
              </span>
              <button className="button primary" type="submit" disabled={busy}>
                {busy ? "Saving…" : step < 2 ? "Continue" : "Save household"}
                {step < 2 ? <ArrowRight size={16} /> : <Check size={16} />}
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
}

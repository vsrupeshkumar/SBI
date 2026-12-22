const pages = demo || cloud;
import { pages as demo, cloud } from "../pages";
import { report } from "../domain";
import { useIncomePeriod } from "./IncomePeriod";
import { periodLabel } from "../domain";
import { useEffect, useRef, useState } from "react";
import { Download, FileText, X, FileType2, LockKeyhole } from "lucide-react";
import type { Profile } from "../domain";

export function ExportPlan({
  profile,
  revision,
  shock,
  prepared,
  onClose,
  onDone,
}: {
  profile: Profile;
  revision: number;
  shock: number;
  prepared: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const { period } = useIncomePeriod();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  const download = async (format: "pdf" | "txt") => {
    setError("");
    setBusy(true);
    try {
      const query = new URLSearchParams({
        shock: String(shock),
        prepare: prepared ? "1" : "0",
        revision: String(revision),
        format,
        start: String(period.start),
        end: String(period.end),
      });
      const r = pages
        ? new Response(report(profile, shock, prepared, period), {
            headers: { "Content-Type": "text/plain;charset=utf-8" },
          })
        : await fetch("/api/report?" + query, {
            signal: AbortSignal.timeout(15000),
          });
      if (!r.ok)
        throw new Error(
          r.status === 409
            ? "Your saved plan changed. Reload this page to export the current version."
            : "Export failed. Please retry or choose the text file.",
        );
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "saath-family-plan." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      onDone();
    } catch (e) {
      setBusy(false);
      setError((e as Error).message);
    }
  };
  return (
    <dialog
      className="export-dialog"
      ref={dialog}
      aria-labelledby="report-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="section-title">
        <h2 id="report-title">Export your plan</h2>
        <button
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
          className="icon-button"
        >
          <X size={20} />
        </button>
      </div>
      <p>
        {profile.example ? "Sample household" : profile.name + " family"} ·{" "}
        {shock
          ? shock +
            "% income dip in " +
            periodLabel(period) +
            (prepared ? " · Adjusted savings" : " · Original savings")
          : "Baseline forecast"}
      </p>
      {(["pdf", "txt"] as const)
        .filter((f) => !pages || f === "txt")
        .map((f) => (
          <button
            key={f}
            onClick={() => download(f)}
            className="format-option"
            disabled={busy}
          >
            {f === "pdf" ? <FileType2 /> : <FileText />}
            <span>
              <b>{f === "pdf" ? "Download PDF" : "Download text file"}</b>
              <small>
                {f === "pdf"
                  ? "One A4 page without your name or city"
                  : "Full calculation notes and household details"}
              </small>
            </span>
            <Download size={18} />
          </button>
        ))}
      <div className="note">
        <LockKeyhole size={16} />
        <span>
          {pages ? "This file includes" : "Both files include"} your monthly
          income and family checklist. Keep them private.
        </span>
      </div>
      {busy && <p role="status">Preparing download…</p>}
      {error && (
        <p role="alert" className="gap">
          {error}
        </p>
      )}
    </dialog>
  );
}

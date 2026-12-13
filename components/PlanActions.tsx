"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** Save one option for later. Saved options show on My dates. */
export function SaveOption({ token, round, index, initial }: { token: string; round: number; index: number; initial: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    const r = await fetch(`/api/dates/${token}/save`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ round, index, saved: !saved }) }).catch(() => null);
    if (r?.ok) setSaved(!saved);
    setBusy(false);
  };
  return (
    <button type="button" className="btn secondary" aria-pressed={saved} disabled={busy} onClick={toggle}>
      {saved ? "Saved" : "Save"}
    </button>
  );
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

/** "Copy to a new day": the same plan on a day the planner picks. Opens the new date. */
export function CopyToDay({ token, round, index, label = "Copy to a new day", className = "btn link" }: { token: string; round: number; index: number; label?: string; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = async () => {
    if (!date) return setError("Pick a day.");
    setBusy(true);
    setError("");
    const r = await fetch(`/api/dates/${token}/copy`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ round, index, date }) }).catch(() => null);
    const data = await r?.json().catch(() => ({}));
    if (!r?.ok) { setBusy(false); return setError(data?.error ?? "Something went wrong. Please try again."); }
    router.push(`/p/${data.plannerToken}`);
  };
  if (!open) return <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div className="stack-sm copy-day">
      <label className="field">New day
        <input type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} autoFocus />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="row">
        <button type="button" className="btn secondary" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
        <button type="button" className="btn" disabled={busy} onClick={copy}>{busy ? <span className="spinner" aria-label="Copying" /> : "Copy plan"}</button>
      </div>
    </div>
  );
}

export function PrintButton() {
  return <button type="button" className="btn no-print" onClick={() => window.print()}>Print</button>;
}

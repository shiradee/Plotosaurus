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

/** "Reuse this date": the same plan with a person and day the planner picks. Opens the new date. */
export function ReuseDate({ token, round, index, partnerName, className = "btn link" }: { token: string; round: number; index: number; partnerName: string; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(partnerName);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reuse = async () => {
    if (!name.trim()) return setError("Enter their first name.");
    if (!date) return setError("Pick a day.");
    setBusy(true);
    setError("");
    const r = await fetch(`/api/dates/${token}/copy`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ round, index, date, partnerName: name.trim() }) }).catch(() => null);
    const data = await r?.json().catch(() => ({}));
    if (!r?.ok) { setBusy(false); return setError(data?.error ?? "Something went wrong. Please try again."); }
    router.push(`/p/${data.plannerToken}`);
  };
  if (!open) return <button type="button" className={className} onClick={() => setOpen(true)}>Reuse this date</button>;
  return (
    <div className="stack-sm copy-day">
      <h3>Reuse this date</h3>
      <label className="field">With
        <input type="text" value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">Day
        <input type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="row">
        <button type="button" className="btn secondary" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
        <button type="button" className="btn" disabled={busy} onClick={reuse}>{busy ? <span className="spinner" aria-label="Creating" /> : "Create date"}</button>
      </div>
    </div>
  );
}

export function PrintButton() {
  return <button type="button" className="btn no-print" onClick={() => window.print()}>Print</button>;
}

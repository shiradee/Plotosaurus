"use client";
import { useState } from "react";

/** Lets a signed-in planner add the phone number they call Plottie from. */
export default function PhoneLink({ initial, plottieNumber }: { initial: string | null; plottieNumber?: string }) {
  const [saved, setSaved] = useState(initial);
  const [editing, setEditing] = useState(!initial);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Something went wrong. Please try again.");
    setSaved(data.phone);
    setPhone("");
    setEditing(false);
  }

  async function remove() {
    setBusy(true);
    await fetch("/api/phone", { method: "DELETE" });
    setBusy(false);
    setSaved(null);
    setEditing(true);
  }

  return (
    <div className="card stack-sm">
      <h2>Plan a date by phone</h2>
      <p className="muted small">
        {plottieNumber ? <>Call Plottie at <a href={`tel:${plottieNumber.replace(/[^\d+]/g, "")}`}>{plottieNumber}</a>. </> : null}
        Add the number you&apos;ll call from. When Plottie recognizes it, she emails your plans to this account and saves them under My dates.
      </p>
      {saved && !editing ? (
        <div className="stack-sm">
          <p>Your number: <b>{saved}</b></p>
          <div style={{ display: "flex", gap: 12 }}>
            <button className="btn link small" onClick={() => setEditing(true)} disabled={busy}>Change number</button>
            <button className="btn link small" onClick={remove} disabled={busy}>Remove number</button>
          </div>
        </div>
      ) : (
        <form className="stack-sm" onSubmit={save}>
          <label className="field">Your mobile number
            <input type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(619) 555-0123" />
          </label>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button className="btn" disabled={busy}>{busy ? <span className="spinner" /> : "Save number"}</button>
            {saved && <button type="button" className="btn link small" onClick={() => setEditing(false)}>Cancel</button>}
          </div>
          {error && <div className="error" role="alert">{error}</div>}
          <p className="muted small">We never text or call this number. It&apos;s only used to recognize you when you call.</p>
        </form>
      )}
    </div>
  );
}

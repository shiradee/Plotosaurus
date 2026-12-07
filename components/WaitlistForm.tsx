"use client";
import Link from "next/link";
import { useState } from "react";

export default function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [research, setResearch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, city: city || undefined, research }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) { setDone(true); return; }
    const j = await res?.json().catch(() => null);
    setError(j?.error ?? "That didn't go through. Try again.");
  }

  if (done) {
    return (
      <div className="card lime stack" style={{ textAlign: "center", padding: "24px 16px" }}>
        <div className="stack-sm">
          <h1>You&apos;re on the interest list</h1>
          <p className="muted">We&apos;ll email you when Plotosaurus opens to more people.{research && " We may also email you about joining user research."}</p>
        </div>
        <Link className="btn secondary" href="/plan/new">Try the demo meanwhile</Link>
      </div>
    );
  }

  return (
    <form className="stack" style={{ gap: 24 }} onSubmit={submit}>
      <div className="stack-sm">
        <h1>Join the interest list</h1>
        <p className="muted">Plotosaurus is in a private test in San Diego County. Leave your email and we&apos;ll let you know when you can plan real dates. You can try the demo now.</p>
      </div>
      <label className="field">Email
        <input type="email" required value={email} maxLength={200} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">City <span className="hint">Optional. Helps us decide where to open next.</span>
        <input type="text" value={city} maxLength={80} autoComplete="address-level2" onChange={(e) => setCity(e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={research} onChange={(e) => setResearch(e.target.checked)} />
        <span>I&apos;m open to user research, like a short interview or trying new features early.</span>
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <button type="submit" className="btn" disabled={busy}>{busy ? "Joining…" : "Join the interest list"}</button>
      <p className="small muted">We only use your email to tell you when Plotosaurus opens and, if you checked the box, to invite you to user research.</p>
    </form>
  );
}

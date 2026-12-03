"use client";
import { useState } from "react";
import { deviceDates } from "@/lib/device";

/** Asks for an email and sends a one-time sign-in link. Dates in `claim` (plus any remembered on this device) are saved to the account. */
export default function SignInForm({ claim = [], button = "Email me a sign-in link" }: { claim?: string[]; button?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const [devLink, setDevLink] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError("");
    try {
      const tokens = [...new Set([...claim, ...deviceDates().map((d) => d.token)])];
      const res = await fetch("/api/auth/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, claim: tokens }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
      setDevLink(data.devLink ?? "");
      setState("sent");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="card lime stack-sm" role="status">
        <p><b>Check your email.</b></p>
        <p className="small">We sent a sign-in link to {email}. It works once and expires in 15 minutes.</p>
        {devLink && <p className="small">Email isn&apos;t set up on this computer. <a href={devLink}>Open the sign-in link</a></p>}
        <button className="btn link small" onClick={() => setState("idle")}>Use a different email</button>
      </div>
    );
  }
  return (
    <form className="stack-sm" onSubmit={submit}>
      <label className="field">Email
        <input type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </label>
      <button className="btn" disabled={state === "busy"}>{state === "busy" ? <span className="spinner" /> : button}</button>
      {error && <div className="error" role="alert">{error}</div>}
    </form>
  );
}

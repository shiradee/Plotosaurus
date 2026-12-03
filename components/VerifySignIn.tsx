"use client";
import { useState } from "react";
import Link from "next/link";
import { deviceDates } from "@/lib/device";

// Sign-in finishes on a button press, not on page load, so email link scanners can't use up the link.
export default function VerifySignIn({ t }: { t: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t, claim: deviceDates().map((d) => d.token) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
      window.location.assign("/dates");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      <h1>Finish signing in</h1>
      <button className="btn" onClick={go} disabled={busy || !t}>{busy ? <span className="spinner" /> : "Sign in to Plotosaurus"}</button>
      {error && (
        <>
          <div className="error" role="alert">{error}</div>
          <Link className="btn secondary" href="/signin">Get a new sign-in link</Link>
        </>
      )}
    </div>
  );
}

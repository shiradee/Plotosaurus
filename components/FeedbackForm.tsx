"use client";
import Link from "next/link";
import { useState } from "react";

type YNM = "yes" | "maybe" | "no";

function Rating({ legend, low, high, value, onChange, from = 1, to = 5 }: {
  legend: string; low: string; high: string; value: number | undefined; onChange: (n: number) => void; from?: number; to?: number;
}) {
  const nums = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <fieldset className="scale">
      <legend className="scale-head">{legend}</legend>
      <div className="scale-stops" style={{ gridTemplateColumns: `repeat(${nums.length}, minmax(0, 1fr))`, gap: nums.length > 5 ? 3 : 6 }}>
        {nums.map((n) => (
          <button key={n} type="button" aria-pressed={value === n} aria-label={`${n} of ${to}`} onClick={() => onChange(n)}>{n}</button>
        ))}
      </div>
      <div className="scale-ends"><span>{low}</span><span>{high}</span></div>
    </fieldset>
  );
}

function Pick<T extends string>({ legend, value, onChange, options }: { legend: string; value: T | undefined; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips" role="radiogroup">
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" className="chip" aria-checked={value === o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </fieldset>
  );
}

const YES_MAYBE_NO: { value: YNM; label: string }[] = [
  { value: "yes", label: "Yes" }, { value: "maybe", label: "Maybe" }, { value: "no", label: "No" },
];

export default function FeedbackForm({ role, dateRef }: { role: "planner" | "partner" | "visitor"; dateRef?: string }) {
  const [went, setWent] = useState<"yes" | "not_yet" | "no">();
  const [planningEase, setPlanningEase] = useState<number>();
  const [bookingEase, setBookingEase] = useState<number>();
  const [helped, setHelped] = useState<number>();
  const [useAgain, setUseAgain] = useState<YNM>();
  const [recommend, setRecommend] = useState<number>();
  const [wouldPay, setWouldPay] = useState<YNM>();
  const [bugs, setBugs] = useState("");
  const [ideas, setIdeas] = useState("");
  const [other, setOther] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    const body = { role, ref: dateRef, went, planningEase, bookingEase, helped, useAgain, recommend, wouldPay, bugs, ideas, other, email };
    const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (res?.ok) { setDone(true); window.scrollTo({ top: 0 }); return; }
    const j = await res?.json().catch(() => null);
    setError(j?.error ?? "Your feedback wasn't sent. Try again.");
  }

  if (done) {
    return (
      <div className="card lime stack" style={{ textAlign: "center", padding: "24px 16px" }}>
        <div className="stack-sm">
          <h1>Thank you!</h1>
          <p className="muted">Your feedback was sent. It helps make Plotosaurus better for everyone.</p>
        </div>
        <Link className="btn secondary" href="/">Back to Plotosaurus</Link>
      </div>
    );
  }

  const planned = role !== "partner";
  return (
    <div className="stack" style={{ gap: 28 }}>
      <div className="stack-sm">
        <h1>Send feedback</h1>
        <p className="muted">Plotosaurus is in a private test. Every question is optional.</p>
      </div>

      <Pick legend="Did you go on the date?" value={went} onChange={setWent}
        options={[{ value: "yes", label: "Yes" }, { value: "not_yet", label: "Not yet" }, { value: "no", label: "No" }]} />

      <Rating legend={planned ? "How easy was it to plan the date?" : "How easy was it to give your preferences?"} low="Very hard" high="Very easy" value={planningEase} onChange={setPlanningEase} />
      {planned && went === "yes" && <Rating legend="How easy was it to book?" low="Very hard" high="Very easy" value={bookingEase} onChange={setBookingEase} />}
      {went === "yes" && <Rating legend="Did Plotosaurus help you have a good date?" low="Not at all" high="A lot" value={helped} onChange={setHelped} />}

      <Pick legend="Would you use Plotosaurus again?" value={useAgain} onChange={setUseAgain} options={YES_MAYBE_NO} />
      <Rating legend="How likely are you to recommend Plotosaurus to a friend?" low="Not likely" high="Very likely" from={0} to={10} value={recommend} onChange={setRecommend} />
      <Pick legend="Would you pay $3 a month for unlimited date planning?" value={wouldPay} onChange={setWouldPay} options={YES_MAYBE_NO} />

      <label className="field">Glitches or bugs <span className="hint">What went wrong, and on which screen?</span>
        <textarea value={bugs} maxLength={4000} onChange={(e) => setBugs(e.target.value)} />
      </label>
      <label className="field">Ideas to improve Plotosaurus
        <textarea value={ideas} maxLength={4000} onChange={(e) => setIdeas(e.target.value)} />
      </label>
      <label className="field">Anything else?
        <textarea value={other} maxLength={4000} onChange={(e) => setOther(e.target.value)} />
      </label>
      <label className="field">Email <span className="hint">Optional. Only if you&apos;re OK with a follow-up question.</span>
        <input type="email" value={email} maxLength={200} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
      </label>

      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="btn" disabled={busy} onClick={submit}>{busy ? "Sending…" : "Send feedback"}</button>
    </div>
  );
}

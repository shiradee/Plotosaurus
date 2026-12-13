"use client";
// One reservation row on the "Plan chosen" screen: Book online, or have Plottie call the venue.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Booking, DateRecord, Plan } from "@/lib/types";
import { bookingLink, googleCalendarLink, mapsLink } from "@/lib/links";
import { MAX_TRIES_PER_STOP, QUIET_WINDOWS, SEATING_LABEL, isActive, isOutside, statusLine } from "@/lib/booking-shared";
import { ChoiceList } from "./Fields";

export function ReservationRow({ rec, plan, stopIndex, canCall, last }: { rec: DateRecord; plan: Plan; stopIndex: number; canCall: boolean; last: boolean }) {
  const stop = plan.stops[stopIndex];
  const online = bookingLink(stop, plan.date);
  const mine = (rec.bookings ?? []).filter((b) => b.stop === stopIndex);
  const latest = mine.at(-1);
  const triesLeft = MAX_TRIES_PER_STOP - mine.reduce((n, b) => n + b.attempts.length, 0);
  const [open, setOpen] = useState(false);
  const busy = !!latest && (isActive(latest) || latest.status === "booked");
  const canAskAgain = canCall && latest && !busy && latest.bookedBy !== "planner" && triesLeft > 0;

  // "Did you book it?" shows after the planner taps Book online, and stays until they answer.
  const askKey = `asked-${rec.plannerToken}-${stopIndex}`;
  const [asking, setAsking] = useState(false);
  useEffect(() => { setAsking(!busy && localStorage.getItem(askKey) === "1"); }, [askKey, busy]);
  const startAsking = () => { localStorage.setItem(askKey, "1"); setTimeout(() => setAsking(true), 500); };
  const stopAsking = () => { localStorage.removeItem(askKey); setAsking(false); };

  return (
    <div className="stack-sm" style={{ gap: 6, paddingBottom: last ? 0 : 12, borderBottom: last ? 0 : "1px solid var(--line-2)" }}>
      <p><b>{stop.time} · {stop.name}</b></p>
      {stop.bookingTip && !busy && <div className="tip">{stop.bookingTip}</div>}
      {latest && <BookingStatus b={latest} />}
      {asking && !open && (
        <DidYouBook rec={rec} stop={stopIndex} venue={stop.name} defaultTime={stop.time} canCall={canCall && !latest}
          onPlottie={() => { stopAsking(); setOpen(true); }} onNotYet={stopAsking} />
      )}
      {!open && !asking && !busy && (
        <div className="row" style={{ flexWrap: "wrap" }}>
          {online && <a className="btn small" href={online.href} target="_blank" rel="noopener noreferrer" onClick={startAsking}>Book online</a>}
          {canCall && !latest && <button className="btn small secondary" onClick={() => setOpen(true)}>Have Plottie call</button>}
          {canAskAgain && <button className="btn small secondary" onClick={() => setOpen(true)}>Ask Plottie to call again</button>}
        </div>
      )}
      {open && <CallForm rec={rec} plan={plan} stopIndex={stopIndex} previous={latest?.bookedBy === "planner" ? undefined : latest} onCancel={() => setOpen(false)} />}
    </div>
  );
}

function DidYouBook({ rec, stop, venue, defaultTime, canCall, onPlottie, onNotYet }: { rec: DateRecord; stop: number; venue: string; defaultTime: string; canCall: boolean; onPlottie: () => void; onNotYet: () => void }) {
  const router = useRouter();
  const [time, setTime] = useState(defaultTime);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function yes(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch(`/api/dates/${rec.plannerToken}/booking/self`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stop, time }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSaving(false);
    if (!res?.ok) return setError(data?.error ?? "Something went wrong. Please try again.");
    onNotYet(); // clears the question
    router.refresh();
  }
  return (
    <form className="card stack-sm" onSubmit={yes} style={{ padding: 12 }}>
      <p><b>Did you book {venue}?</b></p>
      <label className="field">
        <span className="small">Booked time</span>
        <input type="text" required pattern="^\d{1,2}:\d{2}\s?[AaPp][Mm]$" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn small" type="submit" disabled={saving}>{saving ? "Saving…" : `Yes, at ${time}`}</button>
      <div className="row" style={{ flexWrap: "wrap" }}>
        <button className="btn small secondary" type="button" onClick={onNotYet}>Not yet</button>
        {canCall && <button className="btn small secondary" type="button" onClick={onPlottie}>Have Plottie call instead</button>}
      </div>
    </form>
  );
}

function BookingStatus({ b }: { b: Booking }) {
  const outside = isOutside(b);
  const r = b.result ?? {};
  return (
    <div className={b.status === "booked" ? "card lime stack-sm" : "notice stack-sm"} style={{ gap: 4, padding: "10px 12px" }} role="status">
      <p className="small" style={{ fontWeight: 600 }}>{b.status === "booked" ? (b.bookedBy === "planner" ? "Booked" : "Booked by Plottie") : isActive(b) ? "Booking call" : "Plottie's call"}</p>
      <p className="small">{statusLine(b)}</p>
      {outside && <p className="small"><b>{SEATING_LABEL[r.seating!]}.</b> Bring a layer.</p>}
      {b.status === "booked" && r.tableLimitMinutes && <p className="small">Table for {r.tableLimitMinutes} minutes.</p>}
      {r.notes && <p className="small">{r.notes}</p>}
    </div>
  );
}

const FLEX = [
  { value: 0 as const, label: "Exact time only" },
  { value: 30 as const, label: "Up to 30 minutes earlier or later" },
  { value: 60 as const, label: "Up to 1 hour earlier or later" },
];

function CallForm({ rec, plan, stopIndex, previous, onCancel }: { rec: DateRecord; plan: Plan; stopIndex: number; previous?: Booking; onCancel: () => void }) {
  const router = useRouter();
  const stop = plan.stops[stopIndex];
  const map = mapsLink(stop);
  const [phone, setPhone] = useState(previous?.phone ? previous.phone.replace(/^\+1/, "") : stop.phone ?? "");
  const [partySize, setPartySize] = useState(previous?.partySize ?? 2);
  const [time, setTime] = useState(previous?.time ?? stop.time);
  const [flex, setFlex] = useState<0 | 30 | 60>(previous?.flexMinutes ?? 30);
  const [name, setName] = useState(previous?.name ?? rec.setup.plannerName);
  const [notes, setNotes] = useState(previous?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/dates/${rec.plannerToken}/booking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stop: stopIndex, phone, partySize, time: time.trim().toUpperCase().replace(/\s*(AM|PM)$/, " $1"), flexMinutes: flex, name, notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
      onCancel();
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card stack" onSubmit={submit} style={{ padding: 14 }}>
      <h3 style={{ fontSize: 16 }}>Check before Plottie calls</h3>

      <label className="field">
        Phone number
        <input type="tel" inputMode="tel" autoComplete="off" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(619) 555-0123" />
        {map && <span className="hint">Numbers change. <a href={map} target="_blank" rel="noopener noreferrer">Check on Google Maps</a></span>}
      </label>

      <div className="row">
        <label className="field">
          Party size
          <input type="number" min={1} max={12} required value={partySize} onChange={(e) => setPartySize(Number(e.target.value))} />
        </label>
        <label className="field">
          Time
          <input type="text" required pattern="^\d{1,2}:\d{2}\s?[AaPp][Mm]$" value={time} onChange={(e) => setTime(e.target.value)} placeholder="7:00 PM" />
        </label>
      </div>
      <p className="hint" style={{ marginTop: -8 }}>{plan.date && new Date(plan.date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}</p>

      <ChoiceList legend="If that time isn't available" value={flex} onChange={setFlex} options={FLEX} />

      <label className="field">
        Name for the reservation
        <input type="text" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      <label className="field">
        Notes for the host <span className="hint">Optional</span>
        <textarea maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="For example: anniversary, or we need a step-free entrance" />
      </label>

      <details className="howto">
        <summary>How this works</summary>
        <ul>
          <li>Plottie says she&apos;s an AI assistant calling for you, and that the call is recorded.</li>
          <li>She calls only during quiet hours ({QUIET_WINDOWS.map((w) => w.label).join(" or ")}).</li>
          <li>She can accept another seat or a table time limit, and a patio only if the forecast is dry and 60°F or warmer.</li>
          <li>She never changes the day or party size, and never gives card details.</li>
          <li>We email you the result.</li>
        </ul>
      </details>

      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Confirm call"}</button>
      <button className="btn link" type="button" onClick={onCancel} disabled={busy} style={{ justifySelf: "center" }}>Cancel</button>
    </form>
  );
}

/** "Add to calendar": emails the planner an invite that updates itself. Google and Apple files are a fallback. */
export function CalendarInvite({ rec, plan, icsUrl }: { rec: DateRecord; plan: Plan; icsUrl: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">(rec.calendarInvite ? "sent" : "idle");
  const [error, setError] = useState("");
  async function send() {
    setState("sending");
    setError("");
    const res = await fetch(`/api/dates/${rec.plannerToken}/invite`, { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) { setState("idle"); setError(data?.error ?? "Something went wrong. Please try again."); return; }
    setState("sent");
  }
  const files = (
    <div className="row">
      <a className="btn secondary small" href={googleCalendarLink(plan)} target="_blank" rel="noopener noreferrer">Google Calendar</a>
      <a className="btn secondary small" href={icsUrl}>Apple or Outlook</a>
    </div>
  );
  if (!rec.ownerEmail) return files;
  return (
    <div className="stack-sm">
      {state === "sent"
        ? <p className="small">Invite sent to {rec.calendarInvite?.email ?? rec.ownerEmail}. <button className="btn link small" onClick={send}>Send again</button></p>
        : <button className="btn" onClick={send} disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Add to calendar"}</button>}
      {error && <div className="error" role="alert">{error}</div>}
      <details className="howto">
        <summary>How this works</summary>
        <ul>
          <li>We email you a calendar invite. If a booking changes the time, the event in your calendar moves by itself.</li>
          <li>It&apos;s just for you. Your date&apos;s link always shows the latest time.</li>
          <li>Don&apos;t want an email? These add a copy that won&apos;t update:</li>
        </ul>
        {files}
      </details>
    </div>
  );
}

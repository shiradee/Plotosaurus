"use client";
// One reservation row on the "Plan chosen" screen: Book online, or have Plottie call the venue.
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Booking, DateRecord, Plan } from "@/lib/types";
import { bookingLink, mapsLink } from "@/lib/links";
import { MAX_TRIES_PER_STOP, QUIET_WINDOWS, SEATING_LABEL, isActive, isOutside, statusLine } from "@/lib/booking-shared";
import { ChoiceList } from "./Fields";

export function ReservationRow({ rec, plan, stopIndex, canCall, last }: { rec: DateRecord; plan: Plan; stopIndex: number; canCall: boolean; last: boolean }) {
  const stop = plan.stops[stopIndex];
  const online = bookingLink(stop, plan.date);
  const mine = (rec.bookings ?? []).filter((b) => b.stop === stopIndex);
  const latest = mine.at(-1);
  const triesLeft = MAX_TRIES_PER_STOP - mine.reduce((n, b) => n + b.attempts.length, 0);
  const [open, setOpen] = useState(false);
  const canAskAgain = canCall && latest && !isActive(latest) && latest.status !== "booked" && triesLeft > 0;

  return (
    <div className="stack-sm" style={{ gap: 6, paddingBottom: last ? 0 : 12, borderBottom: last ? 0 : "1px solid var(--line-2)" }}>
      <p><b>{stop.time} · {stop.name}</b></p>
      {stop.bookingTip && <div className="tip">{stop.bookingTip}</div>}
      {latest && <BookingStatus b={latest} />}
      {!open && (
        <div className="row" style={{ flexWrap: "wrap" }}>
          {online && latest?.status !== "booked" && <a className="btn small" href={online.href} target="_blank" rel="noopener noreferrer">Book online</a>}
          {canCall && !latest && <button className="btn small secondary" onClick={() => setOpen(true)}>Have Plottie call</button>}
          {canAskAgain && <button className="btn small secondary" onClick={() => setOpen(true)}>Ask Plottie to call again</button>}
        </div>
      )}
      {open && <CallForm rec={rec} plan={plan} stopIndex={stopIndex} previous={latest} onCancel={() => setOpen(false)} />}
    </div>
  );
}

function BookingStatus({ b }: { b: Booking }) {
  const outside = isOutside(b);
  const r = b.result ?? {};
  return (
    <div className={b.status === "booked" ? "card lime stack-sm" : "notice stack-sm"} style={{ gap: 4, padding: "10px 12px" }} role="status">
      <p className="small" style={{ fontWeight: 600 }}>{b.status === "booked" ? "Booked by Plottie" : isActive(b) ? "Booking call" : "Plottie's call"}</p>
      <p className="small">{statusLine(b)}</p>
      {outside && <p className="small"><b>{SEATING_LABEL[r.seating!]}.</b> Bring a layer. The message to your date below now says so too.</p>}
      {b.status === "booked" && r.seating === "inside" && <p className="small">Table inside.</p>}
      {b.status === "booked" && r.tableLimitMinutes && <p className="small">The table is yours for {r.tableLimitMinutes} minutes.</p>}
      {r.notes && <p className="small">Notes from the call: {r.notes}</p>}
      {b.emailed && <p className="small muted">We emailed you the result.</p>}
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
      <h3 style={{ fontSize: 16 }}>Check the details before Plottie calls {stop.name}</h3>

      <label className="field">
        Phone number
        <input type="tel" inputMode="tel" autoComplete="off" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(619) 555-0123" />
        <span className="hint">
          Phone numbers can change. Check it before Plottie calls.{" "}
          {map && <a href={map} target="_blank" rel="noopener noreferrer">Check on Google Maps</a>}
        </span>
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

      <div className="notice stack-sm" style={{ gap: 4 }}>
        <p className="small">Plottie will tell {stop.name} that she&apos;s an AI assistant calling for you, and that the call is recorded.</p>
        <p className="small">She only calls during quiet hours ({QUIET_WINDOWS.map((w) => w.label).join(" or ")}), never at the lunch or dinner rush.</p>
        <p className="small">She can accept a different seat or a table time limit. She&apos;ll only accept a patio if the forecast is dry and at least 60°F. She never changes the day or party size, and never gives card details.</p>
        <p className="small">We&apos;ll email you the result.</p>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      <div className="row">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : `Call ${stop.name}`}</button>
        <button className="btn secondary" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
}

"use client";
// One reservation row on the "Plan chosen" screen: Book online, or have Plottie call the venue.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Booking, DateRecord, Plan, TicketStatus } from "@/lib/types";
import { bookingLink, googleCalendarLink, mapsLink } from "@/lib/links";
import { MAX_TRIES_PER_STOP, QUIET_WINDOWS, SEATING_LABEL, canPickAnother, isActive, isOutside, statusLine, ticketAnswer, ticketsPending, OCCASIONS, SEATING_PREFS, hostNeeds, prettyPhone, tableWishLine } from "@/lib/booking-shared";
import { Chips, ChoiceList } from "./Fields";

export function ReservationRow({ rec, plan, stopIndex, canCall, last }: { rec: DateRecord; plan: Plan; stopIndex: number; canCall: boolean; last: boolean }) {
  if (plan.stops[stopIndex].booking === "buy_tickets") return <TicketRow rec={rec} plan={plan} stopIndex={stopIndex} last={last} />;
  return <TableRow rec={rec} plan={plan} stopIndex={stopIndex} canCall={canCall} last={last} />;
}

const fit = { flex: "1 1 auto" }; // buttons size to their words, then share the row
const rowStyle = (last: boolean) => ({ gap: 6, paddingBottom: last ? 0 : 12, borderBottom: last ? 0 : "1px solid var(--line-2)" });

/** A stop that needs tickets. Plottie never calls these: picking seats and paying by card is the planner's task. */
function TicketRow({ rec, plan, stopIndex, last }: { rec: DateRecord; plan: Plan; stopIndex: number; last: boolean }) {
  const router = useRouter();
  const stop = plan.stops[stopIndex];
  const online = bookingLink(stop, plan.date);
  const answer = ticketAnswer(rec.tickets, stopIndex);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // "Did you get the tickets?" shows after the planner taps Buy tickets, and again until they answer Yes.
  const askKey = `tickets-${rec.plannerToken}-${stopIndex}`;
  const [asking, setAsking] = useState(false);
  useEffect(() => { setAsking(answer === "not_yet" || localStorage.getItem(askKey) === "1"); }, [askKey, answer]);
  const startAsking = () => { localStorage.setItem(askKey, "1"); setTimeout(() => setAsking(true), 500); };

  async function save(status: TicketStatus) {
    setSaving(true);
    setError("");
    const res = await fetch(`/api/dates/${rec.plannerToken}/tickets`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stop: stopIndex, status }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSaving(false);
    if (!res?.ok) return setError(data?.error ?? "Something went wrong. Please try again.");
    if (status === "bought" || status === "backup") localStorage.removeItem(askKey);
    router.refresh();
  }
  async function pickAnother() {
    setSaving(true);
    const res = await fetch(`/api/dates/${rec.plannerToken}/choose`, { method: "DELETE" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setSaving(false);
    if (!res?.ok) return setError(data?.error ?? "Something went wrong. Please try again.");
    router.refresh();
  }

  return (
    <div className="stack-sm" style={rowStyle(last)}>
      <p><b>{stop.time} · {stop.name}</b></p>
      {answer === "bought" && (
        <div className="card lime row" style={{ padding: "10px 12px", justifyContent: "space-between" }} role="status">
          <span className="small" style={{ fontWeight: 600 }}>Tickets: got ’em</span>
          <button style={fit} className="btn small secondary" onClick={() => save("not_yet")} disabled={saving}>Change</button>
        </div>
      )}
      {answer === "backup" && stop.backup && (
        <div className="notice" style={{ padding: "10px 12px" }} role="status">
          <p className="small"><b>Switched to the backup:</b> {stop.backup.name}, {stop.backup.area}</p>
        </div>
      )}
      {answer !== "bought" && answer !== "backup" && (
        <>
          <div className="row" style={{ alignItems: "center" }}>
            <span className="tag" style={{ flex: "none" }}>Your task</span>
            {online && <a className="btn small" href={online.href} target="_blank" rel="noopener noreferrer" onClick={startAsking}>Buy tickets</a>}
          </div>
          {asking && answer !== "new_option" && (
            <div className="card stack-sm" style={{ padding: 12 }}>
              <p><b>Did you get the tickets?</b></p>
              <div className="row" style={{ flexWrap: "wrap" }}>
                <button style={fit} className="btn small" onClick={() => save("bought")} disabled={saving}>Yes</button>
                <button style={fit} className="btn small secondary" onClick={() => save("not_yet")} disabled={saving}>Not yet</button>
                <button style={fit} className="btn small secondary" onClick={() => save("new_option")} disabled={saving}>Need new option</button>
              </div>
            </div>
          )}
          {answer === "new_option" && (
            <div className="card stack-sm" style={{ padding: 12 }}>
              {stop.backup && <p className="small"><b>Backup:</b> {stop.backup.name}, {stop.backup.area}. {stop.backup.description}</p>}
              <div className="row" style={{ flexWrap: "wrap" }}>
                {stop.backup && <button style={fit} className="btn small" onClick={() => save("backup")} disabled={saving}>Use backup</button>}
                {canPickAnother(rec) && <button style={fit} className="btn small secondary" onClick={pickAnother} disabled={saving}>Pick another plan</button>}
                <button style={fit} className="btn small secondary" onClick={() => save("not_yet")} disabled={saving}>Back</button>
              </div>
            </div>
          )}
        </>
      )}
      {error && <div className="error" role="alert">{error}</div>}
    </div>
  );
}

function TableRow({ rec, plan, stopIndex, canCall, last }: { rec: DateRecord; plan: Plan; stopIndex: number; canCall: boolean; last: boolean }) {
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
    <div className="stack-sm" style={rowStyle(last)}>
      <p><b>{stop.time} · {stop.name}</b></p>
      {!busy && ticketsPending(plan, rec.tickets) && <p className="small muted">Get tickets first. If unavailable, you can change plans.</p>}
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
      {b.status === "booked" && tableWishLine(b) && <p className="small">{tableWishLine(b)}</p>}
      {b.status === "booked" && r.tableLimitMinutes && <p className="small">Table for {r.tableLimitMinutes} minutes.</p>}
      {r.notes && <p className="small">{r.notes}</p>}
    </div>
  );
}

const WISH_MUST = [
  { value: false, label: "Book anyway" },
  { value: true, label: "Don't book" },
];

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
  const [notes, setNotes] = useState(previous?.notes ?? hostNeeds(rec));
  const [occasion, setOccasion] = useState(previous?.occasion || "Date night");
  const [seating, setSeating] = useState<string[]>(previous?.seating ?? []);
  const [wishRequired, setWishRequired] = useState(previous?.wishRequired ?? false);
  const [contactPhone, setContactPhone] = useState(previous?.contactPhone ? prettyPhone(previous.contactPhone) : "");
  useEffect(() => {
    if (previous?.contactPhone) return;
    fetch("/api/phone").then((r) => r.json()).then((d) => d?.phone && setContactPhone((p) => p || d.phone)).catch(() => {});
  }, [previous?.contactPhone]);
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
        body: JSON.stringify({ stop: stopIndex, phone, partySize, time: time.trim().toUpperCase().replace(/\s*(AM|PM)$/, " $1"), flexMinutes: flex, name, notes, occasion, seating, wishRequired: seating.length > 0 && wishRequired, contactPhone }),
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

  const [editing, setEditing] = useState<string | null>(phone ? null : "phone");
  const day = plan.date ? new Date(plan.date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "";
  const row = (key: string, label: string, value: React.ReactNode, editor: React.ReactNode, action = "Edit") => (
    <div className="summary-row">
      <div className="summary-head">
        <div><span className="summary-label">{label}</span><span className="summary-value">{value}</span></div>
        <button type="button" className="btn link small" aria-expanded={editing === key} onClick={() => setEditing(editing === key ? null : key)}>{editing === key ? "Done" : action}</button>
      </div>
      {editing === key && <div className="stack-sm" style={{ marginTop: 8 }}>{editor}</div>}
    </div>
  );

  return (
    <form className="card stack" onSubmit={submit} style={{ padding: 14 }}>
      <h3 style={{ fontSize: 16 }}>Booking details</h3>

      <div className="summary">
        {row("phone", "Venue phone", <>{phone || "Not added"}{map && <> · <a href={map} target="_blank" rel="noopener noreferrer">Check on Google Maps</a></>}</>,
          <input aria-label="Venue phone" type="tel" inputMode="tel" autoComplete="off" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(619) 555-0123" />,
          phone ? "Edit" : "Add")}

        {row("when", "Table", `${partySize} ${partySize === 1 ? "person" : "people"}, ${day} at ${time}${flex ? ` (±${flex === 60 ? "1 hr" : "30 min"})` : ""}`, <>
          <div className="row">
            <label className="field">Party size<input type="number" min={1} max={12} required value={partySize} onChange={(e) => setPartySize(Number(e.target.value))} /></label>
            <label className="field">Time<input type="text" required pattern="^\d{1,2}:\d{2}\s?[AaPp][Mm]$" value={time} onChange={(e) => setTime(e.target.value)} placeholder="7:00 PM" /></label>
          </div>
          <ChoiceList legend="If that time isn't available" value={flex} onChange={setFlex} options={FLEX} />
        </>)}

        {row("name", "Name", name, <input aria-label="Name for the reservation" type="text" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />)}

        {row("occasion", "Occasion", occasion, (
          <div className="chips">
            {OCCASIONS.map((o) => <button key={o} type="button" className="chip" aria-pressed={occasion === o} onClick={() => setOccasion(o)}>{o}</button>)}
          </div>
        ))}

        {row("table", "Table preference", seating.length ? `${seating.join(", then ")} · ${wishRequired ? "Don't book" : "Book anyway"}` : "None", <>
          <Chips legend="Tap in order of importance" options={SEATING_PREFS} value={seating} onChange={setSeating} />
          {seating.length > 0 && <ChoiceList legend="If preference not available" value={wishRequired} onChange={setWishRequired} options={WISH_MUST} />}
        </>, seating.length ? "Edit" : "Add")}

        {row("notes", "Notes for the host", notes || "None",
          <textarea aria-label="Notes for the host" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="For example: we need a step-free entrance" />,
          notes ? "Edit" : "Add")}
      </div>

      <label className="field">
        Your phone <span className="hint">Optional. Given only if they ask.</span>
        <input type="tel" inputMode="tel" autoComplete="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="(619) 555-0123" />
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

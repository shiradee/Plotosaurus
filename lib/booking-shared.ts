// Booking calls: rules and helpers that both the server and the planner's screen use.
import type { Booking, BookingStatus, Plan, Stop, TicketAnswer, TicketStatus } from "./types";
import { TZ } from "./options";
import { to24 } from "./links";

export const MAX_TRIES_PER_STOP = 2;
export const MAX_BOOKED_STOPS = 3;
export const CALL_MAX_MINUTES = 4;
export const RETRY_AFTER_MINUTES = 45;

/**
 * Quiet hours, venue time (San Diego). Plottie only calls in these windows, so she never ties up
 * a host stand at lunch or dinner. Friday and Saturday evenings are already outside them.
 */
export const QUIET_WINDOWS: { from: number; to: number; label: string }[] = [
  { from: 10 * 60, to: 11 * 60 + 30, label: "10:00–11:30 AM" },
  { from: 13 * 60 + 30, to: 17 * 60, label: "1:30–5:00 PM" },
];

/** Minutes after midnight from "6:30 PM". */
export const toMinutes = (t: string) => {
  const [h, m] = to24(t).split(":").map(Number);
  return h * 60 + m;
};

/** "6:30 PM" from minutes after midnight. */
export function fromMinutes(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** San Diego wall-clock parts of an instant. */
export function localParts(d: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** The instant for a San Diego date and "HH:MM". */
export function localInstant(date: string, hhmm: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  // Find San Diego's offset at that moment (handles daylight saving), then correct the guess.
  const lp = localParts(new Date(guess));
  const [ly, lmo, ld] = lp.date.split("-").map(Number);
  const asIfUtc = Date.UTC(ly, lmo - 1, ld, Math.floor(lp.minutes / 60), lp.minutes % 60);
  return new Date(guess + (guess - asIfUtc));
}

export const inQuietHours = (d: Date) => {
  const { minutes } = localParts(d);
  return QUIET_WINDOWS.some((w) => minutes >= w.from && minutes < w.to - 5); // leave 5 minutes before a window closes
};

/** The first quiet-hours moment at or after `from`, in 15-minute steps, up to 8 days ahead. */
export function nextQuietTime(from: Date): Date | null {
  const start = new Date(Math.ceil(from.getTime() / 60000) * 60000);
  if (inQuietHours(start)) return start;
  let t = Math.ceil(start.getTime() / (15 * 60000)) * 15 * 60000;
  for (let i = 0; i < 8 * 96; i++, t += 15 * 60000) if (inQuietHours(new Date(t))) return new Date(t);
  return null;
}

/** "today at 1:30 PM", "tomorrow at 10:00 AM", or "Friday at 10:00 AM". */
export function describeWhen(d: Date, now = new Date()): string {
  const day = localParts(d).date;
  const today = localParts(now).date;
  const tomorrow = localParts(new Date(now.getTime() + 86400000)).date;
  const time = fromMinutes(localParts(d).minutes);
  if (day === today) return `today at ${time}`;
  if (day === tomorrow) return `tomorrow at ${time}`;
  return `${new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long" }).format(d)} at ${time}`;
}

export const FINAL: BookingStatus[] = ["booked", "other_times", "no_tables", "waitlist", "needs_card", "refused_ai", "wrong_number", "set_menu", "wish_unavailable", "needs_phone", "no_answer", "failed"];

export const OCCASIONS = ["Date night", "Anniversary", "Birthday", "Don't mention"];
export const SEATING_PREFS = ["Ocean or bay view", "Window", "Booth", "Against the wall", "Quiet corner", "Away from the kitchen"];

/** One line for the planner on what the host said about the table wish. */
export function tableWishLine(b: { seating?: string[]; result?: { tableWish?: { status: string; detail?: string } } }): string {
  const w = b.result?.tableWish;
  if (!b.seating?.length || !w) return "";
  const wish = b.seating[0].toLowerCase();
  const d = w.detail ? ` ${w.detail}` : "";
  switch (w.status) {
    case "promised": return `Table: ${w.detail ? w.detail.replace(/\.$/, "") : b.seating[0].toLowerCase()}, promised.`;
    case "noted": return `Table: your wish (${wish}) is noted on the booking but not promised.${d} Ask again at the host stand, and arriving 10 minutes early helps.`;
    case "not_available": return `Table: no ${wish} that night, so Plottie booked a regular table.${d}`;
    default: return "";
  }
}

/** Host notes from what the planner and partner already told us: access needs and food needs. */
export function hostNeeds(rec: { planner: { access?: string[]; food?: string[] }; partner: { answers?: { access?: string[]; food?: string[] } } }): string {
  const access = [...new Set([...(rec.planner.access ?? []), ...(rec.partner.answers?.access ?? [])])];
  const food = [...new Set([...(rec.planner.food ?? []), ...(rec.partner.answers?.food ?? [])])];
  const a = access.filter((x) => !/parking|walking/i.test(x)).map((x) => x.replace("Step-free or wheelchair access", "a step-free entrance and an accessible table").replace("Guaranteed seating", "guaranteed seating").replace("Low noise", "a quieter table"));
  return [
    a.length ? `We need ${a.join(", ")}.` : "",
    food.length ? `Food needs: ${food.join(", ").toLowerCase()}.` : "",
  ].filter(Boolean).join(" ");
}
export const isActive = (b: Booking) => b.status === "waiting" || b.status === "calling";

/** Short status line for the planner's screen. */
export function statusLine(b: Booking, now = new Date()): string {
  const r = b.result ?? {};
  switch (b.status) {
    case "waiting":
      return b.nextCallAt
        ? `Plottie will call ${describeWhen(new Date(b.nextCallAt), now)}.`
        : "Waiting to call.";
    case "calling":
      return `Plottie is on the phone with ${b.venue} now.`;
    case "booked":
      return b.bookedBy === "planner" ? `You booked it for ${r.bookedTime ?? b.time}.` : `Booked for ${b.partySize} at ${r.bookedTime ?? b.time}, under ${b.name}.`;
    case "other_times":
      return `Nothing booked. ${b.time} wasn't available.${r.otherTimes ? ` They offered ${r.otherTimes}.` : ""}`;
    case "no_tables":
      return "Nothing booked. They're full at that time.";
    case "waitlist":
      return "Nothing booked. They offered a waitlist, and Plottie didn't join it.";
    case "needs_card":
      return "Nothing booked. They need a card or deposit to hold the table, and Plottie never gives card details.";
    case "refused_ai":
      return "Nothing booked. They don't take calls from AI assistants.";
    case "wrong_number":
      return "Nothing booked. The phone number was wrong.";
    case "set_menu":
      return "Nothing booked. That day is a set menu or special only.";
    case "wish_unavailable":
      return "Nothing booked. They couldn't give you the table you asked for.";
    case "needs_phone":
      return "Nothing booked. They need a phone number for the reservation.";
    case "no_answer":
      return `Nothing booked. Nobody answered after ${b.attempts.length} tries.`;
    case "failed":
      return "Nothing booked. The call didn't finish.";
  }
}

export const SEATING_LABEL: Record<string, string> = { inside: "Inside", patio: "Table on the patio", covered_patio: "Table on a covered patio", unknown: "" };
export const isOutside = (b: Booking) => b.status === "booked" && (b.result?.seating === "patio" || b.result?.seating === "covered_patio");
export const LAYER_TIP = "Bring a layer, part of the evening is outside.";

/** The planner's latest ticket answer for a stop, if any. */
export function ticketAnswer(tickets: TicketAnswer[] = [], stop: number): TicketStatus | undefined {
  return [...tickets].reverse().find((t) => t.stop === stop)?.status;
}

/** True while a ticket stop in the plan has no "Yes" and no switch to its backup. */
export function ticketsPending(plan: Plan, tickets: TicketAnswer[] = []): boolean {
  return plan.stops.some((s, i) => s.booking === "buy_tickets" && !["bought", "backup"].includes(ticketAnswer(tickets, i) ?? ""));
}

/** "Pick another plan" is offered only while nothing is booked, being booked, or in the planner's calendar. */
export function canPickAnother(rec: { bookings?: Booking[]; calendarInvite?: unknown }): boolean {
  return !rec.calendarInvite && !(rec.bookings ?? []).some((b) => isActive(b) || b.status === "booked");
}

/** A stop replaced by its backup: same time, walk-in, no tickets. */
function toBackup(s: Stop): Stop {
  const b = s.backup!;
  return { ...s, name: b.name, area: b.area, description: b.description, costEstimate: b.costEstimate, mapsQuery: b.mapsQuery, booking: "walk_in", bookingTip: "", phone: "", event: undefined, backup: undefined };
}

/** The chosen plan with booked times, ticket answers and backups swapped in, for the calendar and the message to the partner. */
export function planWithBookings(plan: Plan, bookings: Booking[] = [], tickets: TicketAnswer[] = []): Plan {
  const stops = plan.stops.map((s0, i) => {
    const t = s0.booking === "buy_tickets" ? ticketAnswer(tickets, i) : undefined;
    if (t === "backup" && s0.backup) return toBackup(s0);
    const s = t === "bought" ? { ...s0, ticketsBought: true } : s0;
    const b = bookings.find((x) => x.stop === i && x.status === "booked");
    if (!b?.result?.bookedTime) return s;
    const seat = SEATING_LABEL[b.result.seating ?? "unknown"];
    return { ...s, time: b.result.bookedTime, bookingTip: b.bookedBy === "planner" ? "You booked this." : `Booked for ${b.partySize} under ${b.name}${seat ? `. ${seat}` : ""}.` };
  });
  return { ...plan, stops, startTime: stops[0]?.time ?? plan.startTime };
}

/** Accepts US numbers in any common format and returns +1XXXXXXXXXX, or null. */
export function toE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10 || /^[01]/.test(ten)) return null;
  return `+1${ten}`;
}

/** (619) 555-0123 */
export function prettyPhone(e164: string): string {
  const d = e164.replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : e164;
}

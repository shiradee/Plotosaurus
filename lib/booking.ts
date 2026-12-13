// Booking calls: Plottie phones a venue to reserve a table for the planner.
// Flow: planner confirms details → wait for quiet hours → call (Retell) → Plottie reports the result
// through report_booking_result → call ends (Retell webhook) → retry or email the planner.
import "server-only";
import { randomBytes } from "node:crypto";
import type { Booking, BookingStatus, DateRecord, Seating, TableWishStatus } from "./types";
import { findByToken, saveDate } from "./store";
import { kvGet, kvPut } from "./kv";
import { sendEmail } from "./email";
import { bookingLink, mapsLink, to24 } from "./links";
import { nextInvite } from "./invite";
import { formatDay } from "./options";
import { SAN_DIEGO } from "./sun";
import {
  FINAL, MAX_TRIES_PER_STOP, RETRY_AFTER_MINUTES, SEATING_LABEL,
  fromMinutes, inQuietHours, localInstant, localParts, nextQuietTime, prettyPhone, toMinutes,
  tableWishLine, toE164,
} from "./booking-shared";

const log = (event: string, data: Record<string, unknown>) => console.log(`[booking] ${JSON.stringify({ event, ...data })}`);

// ---------- Who can use it ----------

/** Booking calls are on per planner (an email allowlist), so they can become a paid feature later. "*" allows every signed-in planner. */
export function bookingAllowedFor(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.BOOKING_CALLS_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes("*") || list.includes(email.toLowerCase());
}

export const bookingConfigured = () =>
  !!(process.env.RETELL_API_KEY?.trim() && process.env.RETELL_BOOKER_AGENT_ID?.trim() && process.env.PLOTTIE_PHONE?.trim());

const callsPerDay = () => Number(process.env.BOOKING_CALLS_PER_DAY) || 10;

// ---------- Queue and daily cap (small kv records) ----------

const QUEUE_KEY = "bookingqueue-all";
const dayKey = () => `bookingcalls-${localParts(new Date()).date}`;

async function enqueue(token: string) {
  const q = (await kvGet<string[]>(QUEUE_KEY)) ?? [];
  if (!q.includes(token)) await kvPut(QUEUE_KEY, [...q, token]);
}
async function callsToday() {
  return (await kvGet<{ count: number }>(dayKey()))?.count ?? 0;
}
async function countCall() {
  const key = dayKey();
  const n = (await kvGet<{ count: number }>(key))?.count ?? 0;
  await kvPut(key, { count: n + 1 });
}

// ---------- Weather (US National Weather Service: free, no key) ----------

/** Patio rule for the reservation time: OK if rain chance is under 30% and it's at least 60°F. */
export async function patioRule(date: string, time: string): Promise<{ patio: Booking["patio"]; weather: string }> {
  const when = localInstant(date, to24(time));
  if (when.getTime() - Date.now() > 6.5 * 86400000) return { patio: "unknown", weather: "Too far out for an hourly forecast." };
  try {
    const ua = { "User-Agent": "Plotosaurus (https://plotosaur.us)", Accept: "application/geo+json" };
    const pt = await fetch(`https://api.weather.gov/points/${SAN_DIEGO.lat},${SAN_DIEGO.lng}`, { headers: ua, signal: AbortSignal.timeout(5000) }).then((r) => r.json());
    const url = pt?.properties?.forecastHourly;
    if (!url) throw new Error("no forecast url");
    const fc = await fetch(url, { headers: ua, signal: AbortSignal.timeout(5000) }).then((r) => r.json());
    const p = (fc?.properties?.periods ?? []).find((x: { startTime: string; endTime: string }) => new Date(x.startTime) <= when && when < new Date(x.endTime));
    if (!p) return { patio: "unknown", weather: "No forecast for that hour yet." };
    const temp = Number(p.temperature);
    const rain = Number(p.probabilityOfPrecipitation?.value ?? 0);
    const ok = rain < 30 && temp >= 60;
    return { patio: ok ? "ok" : "not_ok", weather: `${temp}°F, ${rain}% chance of rain` };
  } catch (e) {
    log("weather_error", { error: String(e) });
    return { patio: "unknown", weather: "Forecast unavailable." };
  }
}

// ---------- Creating a booking ----------

export interface BookingRequest { stop: number; phone: string; partySize: number; time: string; flexMinutes: 0 | 30 | 60; name: string; notes: string; occasion: string; seating: string[]; wishRequired: boolean; contactPhone: string | null }

export function triesUsed(rec: DateRecord, stop: number) {
  return (rec.bookings ?? []).filter((b) => b.stop === stop).reduce((n, b) => n + b.attempts.length, 0);
}

/** Saves the planner's confirmed request and calls now if it's quiet hours. Returns the booking or an error message. */
export async function createBooking(rec: DateRecord, req: BookingRequest): Promise<Booking | string> {
  if (!rec.chosen) return "Choose a plan first.";
  const plan = rec.rounds[rec.chosen.round].plans[rec.chosen.index];
  const stop = plan.stops[req.stop];
  if (!stop) return "That stop isn't in the plan.";
  if (stop.booking === "walk_in" || stop.booking === "none") return "This stop doesn't need a booking.";
  if (stop.booking === "buy_tickets") return "Tickets need a seat choice and a card, so you buy these yourself.";
  const existing = (rec.bookings ?? []).filter((b) => b.stop === req.stop);
  if (existing.some((b) => b.status === "waiting" || b.status === "calling" || b.status === "booked")) return "Plottie is already booking this stop.";
  if (triesUsed(rec, req.stop) >= MAX_TRIES_PER_STOP) return `Plottie has already called ${stop.name} ${MAX_TRIES_PER_STOP} times. Please book online or call them yourself.`;
  if (new Set((rec.bookings ?? []).map((b) => b.stop).concat(req.stop)).size > 3) return "Plottie can book up to 3 stops per date.";

  const resAt = localInstant(plan.date, to24(req.time));
  const firstCall = rec.demo ? new Date() : nextQuietTime(new Date());
  if (!firstCall || firstCall.getTime() > resAt.getTime() - 60 * 60000) {
    return "It's too late for Plottie to call before this reservation. Please book online or call them yourself.";
  }

  const b: Booking = {
    id: randomBytes(9).toString("base64url"),
    stop: req.stop,
    venue: stop.name,
    phone: req.phone,
    partySize: req.partySize,
    date: plan.date,
    time: req.time,
    flexMinutes: req.flexMinutes,
    name: req.name.trim(),
    notes: req.notes.trim(),
    occasion: req.occasion === "Don't mention" ? "" : req.occasion,
    seating: req.seating,
    wishRequired: req.wishRequired || undefined,
    contactPhone: req.contactPhone ?? undefined,
    patio: "unknown",
    status: "waiting",
    createdAt: new Date().toISOString(),
    nextCallAt: firstCall.toISOString(),
    attempts: [],
  };

  if (rec.demo) {
    // Demo: no real call. Show what a booked result looks like.
    Object.assign(b, { demo: true, status: "booked", nextCallAt: undefined, result: { bookedTime: req.time, seating: "inside", notes: "Demo only. No call was made." } });
    rec.bookings = [...(rec.bookings ?? []), b];
    await saveDate(rec);
    return b;
  }

  rec.bookings = [...(rec.bookings ?? []), b];
  await saveDate(rec);
  log("created", { date: rec.id, booking: b.id, venue: b.venue, nextCallAt: b.nextCallAt });
  if (inQuietHours(new Date())) await placeCall(rec, b);
  else await enqueue(rec.plannerToken);
  return b;
}

// ---------- Placing a call ----------

async function placeCall(rec: DateRecord, b: Booking): Promise<void> {
  if (await callsToday() >= callsPerDay()) {
    b.nextCallAt = nextQuietTime(localInstant(localParts(new Date(Date.now() + 86400000)).date, "00:00"))?.toISOString();
    log("daily_cap", { booking: b.id, nextCallAt: b.nextCallAt });
    await saveDate(rec);
    await enqueue(rec.plannerToken);
    return;
  }
  const w = await patioRule(b.date, b.time);
  b.patio = w.patio;
  b.weather = w.weather;
  const t = toMinutes(b.time);
  const vars: Record<string, string> = {
    booking_id: b.id,
    planner_name: b.name,
    venue_name: b.venue,
    party_size: String(b.partySize),
    date_spoken: formatDay(b.date),
    time_spoken: b.time,
    earliest_time: fromMinutes(t - b.flexMinutes),
    latest_time: fromMinutes(t + b.flexMinutes),
    patio_rule: w.patio, // ok | not_ok | unknown
    notes: b.notes || "none",
    occasion: b.occasion || "none",
    seating_prefs: b.seating?.length ? b.seating.join(", ") : "none",
    wish_required: b.wishRequired ? "yes" : "no",
    contact_phone: b.contactPhone ? prettyPhone(b.contactPhone) : "none",
  };
  b.status = "calling";
  b.attempts.push({ at: new Date().toISOString() });
  await saveDate(rec);

  const base = process.env.RETELL_API_BASE ?? "https://api.retellai.com";
  const auth = { Authorization: `Bearer ${process.env.RETELL_API_KEY!.trim()}` };
  const fromNumber = toE164(process.env.PLOTTIE_PHONE!) ?? process.env.PLOTTIE_PHONE!.replace(/[^\d+]/g, "");
  const agentId = process.env.RETELL_BOOKER_AGENT_ID!.trim();
  const res = await fetch(`${base}/v2/create-phone-call`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      from_number: fromNumber,
      to_number: b.phone,
      override_agent_id: agentId,
      retell_llm_dynamic_variables: vars,
      metadata: { plannerToken: rec.plannerToken, bookingId: b.id },
      idempotency_key: `${b.id}-${b.attempts.length}`, // a repeated request can't place a second call
    }),
  }).catch((e) => { log("call_error", { booking: b.id, error: String(e) }); return null; });

  if (!res?.ok) {
    const detail = res ? await res.text().catch(() => "") : "network";
    // Say which setting is wrong: the booker agent ID or Plottie's number.
    const check = async (path: string) => (await fetch(`${base}${path}`, { headers: auth }).catch(() => null))?.status ?? 0;
    const agentStatus = res?.status === 404 ? await check(`/get-agent/${encodeURIComponent(agentId)}`) : undefined;
    const numberStatus = res?.status === 404 ? await check(`/get-phone-number/${encodeURIComponent(fromNumber)}`) : undefined;
    log("call_rejected", { booking: b.id, status: res?.status, detail: detail.slice(0, 300), agentStatus, numberStatus, agentIdStart: agentId.slice(0, 6), agentIdLength: agentId.length, fromNumberEnd: fromNumber.slice(-4) });
    b.status = "failed";
    b.attempts[b.attempts.length - 1].outcome = "call_not_placed";
    await saveDate(rec);
    await finish(rec, b);
    return;
  }
  const { call_id } = await res.json();
  b.attempts[b.attempts.length - 1].callId = call_id;
  await countCall();
  await saveDate(rec);
  await enqueue(rec.plannerToken); // the scheduled run watches for calls that never report an ending
  log("call_placed", { booking: b.id, callId: call_id, venue: b.venue, patio: w.patio, weather: w.weather });
}

// ---------- The scheduled run (every 15 minutes in quiet hours) ----------

export async function runQueue(): Promise<{ placed: number; checked: number }> {
  const q = (await kvGet<string[]>(QUEUE_KEY)) ?? [];
  const keep: string[] = [];
  let placed = 0;
  const now = Date.now();
  for (const token of q) {
    const rec = await findByToken(token, "planner").catch(() => null);
    if (!rec?.bookings) continue;
    for (const b of rec.bookings) {
      // A call with no ending reported after 15 minutes: close it out.
      if (b.status === "calling" && now - new Date(b.attempts.at(-1)?.at ?? 0).getTime() > 15 * 60000) {
        if (!b.result) b.status = "failed";
        await saveDate(rec);
        await finish(rec, b);
      }
      // A result Plottie reported whose call-ended webhook never came: email after 10 minutes.
      if (FINAL.includes(b.status) && !b.emailed && !b.demo && now - new Date(b.attempts.at(-1)?.at ?? 0).getTime() > 10 * 60000) await finish(rec, b);
      if (b.status !== "waiting" || !b.nextCallAt || new Date(b.nextCallAt).getTime() > now) continue;
      if (!inQuietHours(new Date())) continue;
      const plan = rec.rounds[rec.chosen!.round].plans[rec.chosen!.index];
      if (localInstant(plan.date, to24(b.time)).getTime() - now < 60 * 60000) {
        b.status = b.attempts.length ? "no_answer" : "failed";
        await saveDate(rec);
        await finish(rec, b);
        continue;
      }
      await placeCall(rec, b);
      placed++;
    }
    if (rec.bookings.some((b) => b.status === "waiting" || b.status === "calling" || (FINAL.includes(b.status) && !b.emailed && !b.demo && !!rec.ownerEmail))) keep.push(token);
  }
  // Re-read before writing so a booking queued during this run isn't lost.
  const latest = (await kvGet<string[]>(QUEUE_KEY)) ?? [];
  await kvPut(QUEUE_KEY, [...new Set([...keep, ...latest.filter((t) => !q.includes(t))])]);
  log("run", { checked: q.length, placed });
  return { placed, checked: q.length };
}

// ---------- Results from the call ----------

async function findBooking(plannerToken: string | undefined, bookingId: string | undefined) {
  if (!plannerToken || !bookingId) return null;
  const rec = await findByToken(plannerToken, "planner");
  const b = rec?.bookings?.find((x) => x.id === bookingId);
  return rec && b ? { rec, b } : null;
}

const OUTCOMES: Record<string, BookingStatus> = {
  booked: "booked",
  other_times_offered: "other_times",
  no_tables: "no_tables",
  waitlist_offered: "waitlist",
  needs_card: "needs_card",
  refused_ai: "refused_ai",
  wrong_number: "wrong_number",
  set_menu_only: "set_menu",
  needs_phone: "needs_phone",
  table_wish_unavailable: "wish_unavailable",
};

/** Plottie calls report_booking_result during the call. Returns what Plottie hears back. */
export async function reportResult(call: { metadata?: Record<string, string>; retell_llm_dynamic_variables?: Record<string, string> } | undefined, args: Record<string, unknown>): Promise<string> {
  const found = await findBooking(call?.metadata?.plannerToken, call?.metadata?.bookingId ?? call?.retell_llm_dynamic_variables?.booking_id);
  if (!found) return "I couldn't find this booking. Thank the host and end the call.";
  const { rec, b } = found;
  const outcome = String(args.outcome ?? "");
  let status = OUTCOMES[outcome] ?? "failed";
  const bookedTime = String(args.booked_time ?? "").trim();
  if (status === "booked") {
    // Double-check the time is inside the planner's window.
    const ok = bookedTime && Math.abs(toMinutes(bookedTime) - toMinutes(b.time)) <= b.flexMinutes;
    if (!ok) status = "other_times";
  }
  const seating = (["inside", "patio", "covered_patio"].includes(String(args.seating)) ? args.seating : "unknown") as Seating;
  b.status = status;
  b.result = {
    bookedTime: status === "booked" ? bookedTime : undefined,
    seating: status === "booked" ? seating : undefined,
    tableLimitMinutes: Number(args.table_limit_minutes) || undefined,
    otherTimes: String(args.other_times ?? "").trim() || (status === "other_times" && bookedTime ? bookedTime : undefined),
    tableWish: b.seating?.length ? { status: (["promised", "noted", "not_available"].includes(String(args.table_wish)) ? args.table_wish : "not_asked") as TableWishStatus, detail: String(args.table_detail ?? "").trim() || undefined } : undefined,
    notes: [args.notes, args.special_offered && `Offered: ${args.special_offered}`, args.policies].map((x) => String(x ?? "").trim()).filter(Boolean).join(" ") || undefined,
  };
  const last = b.attempts.at(-1);
  if (last) last.outcome = outcome;
  await saveDate(rec);
  log("result", { booking: b.id, outcome, status, seating, bookedTime });
  return status === "booked" ? "Saved. Confirm the details back to the host, thank them, and end the call." : "Saved. Thank the host and end the call.";
}

const RETRY_REASONS = ["voicemail_reached", "dial_no_answer", "dial_busy"];

/** Retell's webhook when a call ends. Records length and cost, then retries or tells the planner. */
export async function callEnded(call: { call_id?: string; metadata?: Record<string, string>; disconnection_reason?: string; duration_ms?: number; call_cost?: { combined_cost?: number } }) {
  const found = await findBooking(call.metadata?.plannerToken, call.metadata?.bookingId);
  if (!found) return;
  const { rec, b } = found;
  const attempt = b.attempts.find((a) => a.callId === call.call_id) ?? b.attempts.at(-1);
  if (attempt) {
    attempt.disconnection = call.disconnection_reason;
    attempt.seconds = call.duration_ms ? Math.round(call.duration_ms / 1000) : undefined;
    attempt.costUsd = call.call_cost?.combined_cost != null ? call.call_cost.combined_cost / 100 : undefined; // Retell reports cents
    attempt.outcome ??= call.disconnection_reason;
  }
  if (b.status === "calling") {
    const noAnswer = RETRY_REASONS.includes(call.disconnection_reason ?? "");
    if (noAnswer && triesUsed(rec, b.stop) < MAX_TRIES_PER_STOP) {
      b.status = "waiting";
      b.nextCallAt = nextQuietTime(new Date(Date.now() + RETRY_AFTER_MINUTES * 60000))?.toISOString();
      await saveDate(rec);
      await enqueue(rec.plannerToken);
      log("retry_scheduled", { booking: b.id, reason: call.disconnection_reason, nextCallAt: b.nextCallAt });
      return;
    }
    b.status = noAnswer ? "no_answer" : "failed";
  }
  await saveDate(rec);
  log("ended", { booking: b.id, status: b.status, reason: call.disconnection_reason, seconds: attempt?.seconds, costUsd: attempt?.costUsd });
  await finish(rec, b);
}

// ---------- Telling the planner ----------

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function resultEmail(rec: DateRecord, b: Booking, url: string) {
  const plan = rec.rounds[rec.chosen!.round].plans[rec.chosen!.index];
  const stop = plan.stops[b.stop];
  const day = formatDay(b.date);
  const r = b.result ?? {};
  const online = bookingLink(stop, plan.date);
  const map = mapsLink(stop);
  const fallback = `${online ? `Book online: ${online.href}\n` : ""}Call them yourself: ${prettyPhone(b.phone)}`;
  let subject: string;
  let lines: string[];
  switch (b.status) {
    case "booked": {
      const time = r.bookedTime ?? b.time;
      subject = `Booked: ${b.venue}, ${day} at ${time}`;
      lines = [
        `Plottie booked a table for ${b.partySize} at ${b.venue} on ${day} at ${time}, under the name ${b.name}.`,
        ...(time !== b.time ? [`That's a different time from the plan (${b.time}), inside the window you allowed. Your calendar file uses ${time}.`] : []),
        ...(r.seating === "patio" || r.seating === "covered_patio"
          ? [`${SEATING_LABEL[r.seating]}. Bring a layer, and tell your date to bring one too.${b.patio === "unknown" ? " The forecast wasn't out yet, so check the weather the day before." : ""}`]
          : r.seating === "inside" ? ["Table inside."] : []),
        ...(tableWishLine(b) ? [tableWishLine(b)] : []),
        ...(r.tableLimitMinutes ? [`The table is yours for ${r.tableLimitMinutes} minutes.`] : []),
        ...(r.notes ? [`Notes from the call: ${r.notes}`] : []),
        "Open the calendar invite attached to add it, or to update the event you already have.",
      ];
      break;
    }
    case "other_times":
      subject = `Not booked: ${b.venue} offered other times`;
      lines = [`${b.venue} didn't have a table at ${b.time} on ${day}.${r.otherTimes ? ` They offered ${r.otherTimes}.` : ""} Nothing is booked.`, "To take another time, open your plan and ask Plottie to call again with that time, or book it yourself.", fallback];
      break;
    case "no_tables":
      subject = `Not booked: ${b.venue} is full`;
      lines = [`${b.venue} is fully booked at that time on ${day}. Nothing is booked.`, "You can book another time yourself, or pick a different place.", fallback];
      break;
    case "waitlist":
      subject = `Not booked: ${b.venue} has a waitlist`;
      lines = [`${b.venue} is full at that time but offered a waitlist. Plottie didn't put your name on it. Nothing is booked.`, fallback];
      break;
    case "needs_card":
      subject = `Not booked: ${b.venue} needs a card`;
      lines = [`${b.venue} needs a card or deposit to hold the table. Plottie never gives card details, so nothing is booked.`, fallback];
      break;
    case "refused_ai":
      subject = `Not booked: ${b.venue} doesn't take AI calls`;
      lines = [`${b.venue} asked not to be booked by an AI assistant, so nothing is booked.`, fallback];
      break;
    case "set_menu":
      subject = `Not booked: ${b.venue} has a set menu that day`;
      lines = [`${b.venue} only has a special or set menu on ${day}, which can change the cost, so Plottie didn't book it.${r.notes ? ` ${r.notes}` : ""}`, fallback];
      break;
    case "wish_unavailable":
      subject = `Not booked: no ${b.seating?.[0]?.toLowerCase() ?? "table you asked for"} at ${b.venue}`;
      lines = [`${b.venue} couldn't give you ${b.seating?.join(" or ").toLowerCase()} on ${day}, and you asked Plottie not to book without it, so nothing is booked.${r.tableWish?.detail ? ` ${r.tableWish.detail}` : r.notes ? ` ${r.notes}` : ""}`, fallback];
      break;
    case "needs_phone":
      subject = `Not booked: ${b.venue} needs a phone number`;
      lines = [`${b.venue} needs a phone number to hold the table, and none was given, so nothing is booked.`, fallback];
      break;
    case "wrong_number":
      subject = `Not booked: wrong number for ${b.venue}`;
      lines = [`The number Plottie called (${prettyPhone(b.phone)}) wasn't ${b.venue}. Nothing is booked.`, ...(map ? [`Check the number on Google Maps: ${map}`] : []), fallback];
      break;
    case "no_answer":
      subject = `Not booked: no answer at ${b.venue}`;
      lines = [`Plottie called ${b.venue} ${b.attempts.length} times and nobody answered. Nothing is booked.`, fallback];
      break;
    default:
      subject = `Not booked: call to ${b.venue} didn't finish`;
      lines = [`Plottie's call to ${b.venue} didn't finish, so nothing is booked.`, fallback];
  }
  const text = [...lines, "", `See your plan: ${url}`].join("\n\n");
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#173f47;max-width:480px;margin:0 auto;padding:24px">
<p style="font-family:Unbounded,Arial,sans-serif;font-weight:700;font-size:18px;margin:0 0 20px">plotosaurus<span style="color:#1f7a80">.</span></p>
<h1 style="font-size:20px;margin:0 0 12px">${esc(subject)}</h1>
${lines.map((l) => `<p style="font-size:16px;line-height:1.5;margin:0 0 14px">${esc(l).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</p>`).join("\n")}
<p style="margin:8px 0 0"><a href="${esc(url)}" style="display:inline-block;background:#1f7a80;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:99px">See your plan</a></p>
</div>`;
  return { subject, text, html };
}

/** Emails the planner once a booking reaches a final state. */
async function finish(rec: DateRecord, b: Booking) {
  if (!FINAL.includes(b.status) || b.emailed || b.demo || !rec.ownerEmail) return;
  const origin = process.env.PUBLIC_ORIGIN ?? "https://plotosaur.us";
  const url = `${origin}/p/${rec.plannerToken}`;
  const msg = resultEmail(rec, b, url);
  // Booked: the email carries a calendar invite (or an update that moves the one already sent).
  // Not booked: if an invite was sent, the update adds "Not booked yet" to the event.
  const inv = b.status === "booked" || rec.calendarInvite ? nextInvite(rec) : null;
  if (inv?.isUpdate) msg.text += "\n\nThe calendar invite attached updates the event already in your calendar.";
  const sent = await sendEmail({ to: rec.ownerEmail, ...msg, attachments: inv ? [inv.attachment] : undefined });
  if (sent) {
    b.emailed = true;
    inv?.commit();
    await saveDate(rec);
  }
  log("emailed", { booking: b.id, status: b.status, sent });
}


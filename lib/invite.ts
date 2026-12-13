// Calendar invites by email. Unlike a downloaded .ics or a Google "add event" link, an emailed invite
// (METHOD:REQUEST) can be updated later: same UID + a higher SEQUENCE moves the event in Google,
// Apple and Outlook. Plottie uses that when a booking changes the time.
import "server-only";
import type { DateRecord, Plan } from "./types";
import { saveDate } from "./store";
import { sendEmail } from "./email";
import { to24 } from "./links";
import { formatDay } from "./options";
import { localInstant, planWithBookings } from "./booking-shared";

const ORGANIZER = "hello@plotosaur.us";
const origin = () => process.env.PUBLIC_ORIGIN ?? "https://plotosaur.us";

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
const fold = (line: string) => line.length <= 60 ? line : line.match(/.{1,60}/g)!.join("\r\n ");

function times(plan: Plan) {
  const start = localInstant(plan.date, to24(plan.startTime));
  let end = localInstant(plan.date, to24(plan.endTime));
  if (end <= start) end = new Date(end.getTime() + 86400000); // runs past midnight
  return { start, end };
}

/** The plan as it stands now: booked times swapped in. */
export const currentPlan = (rec: DateRecord) => planWithBookings(rec.rounds[rec.chosen!.round].plans[rec.chosen!.index], rec.bookings, rec.tickets);

/** Lines about each reservation, for the event description. */
function bookingNotes(rec: DateRecord): string[] {
  return (rec.bookings ?? []).filter((b) => !b.demo).map((b) => {
    if (b.status === "booked") return `Booked: ${b.venue} at ${b.result?.bookedTime ?? b.time} for ${b.partySize}, under ${b.name}.`;
    if (b.status === "waiting" || b.status === "calling") return `Booking in progress: ${b.venue}.`;
    return `Not booked yet: ${b.venue}. Book online or call them.`;
  });
}

export function inviteIcs(rec: DateRecord, email: string, sequence: number, method: "REQUEST" | "CANCEL" = "REQUEST") {
  const plan = currentPlan(rec);
  const { start, end } = times(plan);
  const url = `${origin()}/p/${rec.plannerToken}`;
  const description = [plan.summary, "", ...plan.stops.map((s) => `${s.time} · ${s.name}${s.area ? ` (${s.area})` : ""}`), "", ...bookingNotes(rec), "", "Please don't forward this invite or add your date as a guest: they would see the full plan, and later changes may not reach them. Their own link always shows the latest time.", "", `Your plan: ${url}`].join("\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Plotosaurus//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${rec.id}@plotosaur.us`,
    `SEQUENCE:${sequence}`,
    `DTSTAMP:${utc(new Date())}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${esc(`Date with ${rec.setup.partnerName}: ${plan.title}`)}`,
    `DESCRIPTION:${esc(description)}`,
    `LOCATION:${esc(plan.stops[0]?.mapsQuery ?? "")}`,
    `URL:${url}`,
    `ORGANIZER;CN=Plotosaurus:mailto:${ORGANIZER}`,
    // Already accepted, and no RSVP requested, so calendars don't send replies back to us.
    `ATTENDEE;CN=${esc(rec.setup.plannerName)};ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;RSVP=FALSE:mailto:${email}`,
    `STATUS:${method === "CANCEL" ? "CANCELLED" : "CONFIRMED"}`,
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return { ics: lines.map(fold).join("\r\n"), start: start.toISOString(), end: end.toISOString(), note: bookingNotes(rec).join(" ") };
}

/** The attachment that makes an email an invite (or an update to one). */
export function inviteAttachment(ics: string, method: "REQUEST" | "CANCEL" = "REQUEST") {
  return { filename: "invite.ics", content: Buffer.from(ics).toString("base64"), content_type: `text/calendar; charset=utf-8; method=${method}` };
}

/**
 * The next invite for this date: a first invite, or an update to the one we sent.
 * Call `commit` after the email is sent so the next update uses a higher sequence.
 */
export function nextInvite(rec: DateRecord) {
  const email = rec.calendarInvite?.email ?? rec.ownerEmail!;
  const sequence = rec.calendarInvite ? rec.calendarInvite.sequence + 1 : 0;
  const inv = inviteIcs(rec, email, sequence);
  return {
    ...inv,
    email,
    isUpdate: !!rec.calendarInvite,
    changedTime: !!rec.calendarInvite && (rec.calendarInvite.start !== inv.start || rec.calendarInvite.end !== inv.end),
    changedNote: !!rec.calendarInvite && rec.calendarInvite.note !== inv.note,
    attachment: inviteAttachment(inv.ics),
    commit: () => { rec.calendarInvite = { email, sequence, sentAt: new Date().toISOString(), start: inv.start, end: inv.end, note: inv.note }; },
  };
}

const button = (url: string, label: string) =>
  `<p style="margin:8px 0 0"><a href="${url}" style="display:inline-block;background:#1f7a80;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:99px">${label}</a></p>`;
const htmlEsc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Emails the planner the invite (first time) or an update. Returns false if there's no email to send to. */
export async function sendInvite(rec: DateRecord, opts: { force?: boolean } = {}): Promise<boolean> {
  if (!rec.chosen || (!rec.ownerEmail && !rec.calendarInvite)) return false;
  const inv = nextInvite(rec);
  if (inv.isUpdate && !inv.changedTime && !inv.changedNote && !opts.force) return true; // nothing new to say
  const plan = currentPlan(rec);
  const when = `${formatDay(plan.date)}, ${plan.startTime}–${plan.endTime}`;
  const subject = inv.isUpdate
    ? inv.changedTime ? `Updated: your date is now ${when}` : `Updated calendar invite: ${plan.title}`
    : `Calendar invite: ${plan.title}, ${formatDay(plan.date)}`;
  const lines = inv.isUpdate
    ? [
        inv.changedTime ? `Your date with ${rec.setup.partnerName} is now ${when}. This update moves the event already in your calendar.` : "This update adds the latest booking details to the event already in your calendar.",
        ...(inv.note ? [inv.note] : []),
      ]
    : [
        `Your date with ${rec.setup.partnerName}: ${plan.title}, ${when}.`,
        "Open the invite and tap Yes or Add to calendar. If a booking changes the time, we'll send an update that moves this event, so you won't need to fix it yourself.",
        "This invite is just for you. Please don't forward it or add your date as a guest: they would see the full plan, and later changes may not reach them. Their own link always shows the latest time.",
      ];
  const url = `${origin()}/p/${rec.plannerToken}`;
  const sent = await sendEmail({
    to: inv.email,
    subject,
    text: [...lines, "", `See your plan: ${url}`].join("\n\n"),
    html: `<div style="font-family:Inter,Arial,sans-serif;color:#173f47;max-width:480px;margin:0 auto;padding:24px">
<p style="font-family:Unbounded,Arial,sans-serif;font-weight:700;font-size:18px;margin:0 0 20px">plotosaurus<span style="color:#1f7a80">.</span></p>
<h1 style="font-size:20px;margin:0 0 12px">${htmlEsc(subject)}</h1>
${lines.map((l) => `<p style="font-size:16px;line-height:1.5;margin:0 0 14px">${htmlEsc(l)}</p>`).join("\n")}
${button(htmlEsc(url), "See your plan")}
</div>`,
    attachments: [inv.attachment],
  });
  if (sent) {
    inv.commit();
    await saveDate(rec);
  }
  console.log(`[invite] ${JSON.stringify({ date: rec.id, sequence: inv.isUpdate ? rec.calendarInvite?.sequence : 0, update: inv.isUpdate, changedTime: inv.changedTime, sent })}`);
  return sent;
}

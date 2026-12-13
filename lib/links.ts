// Outbound links: maps, booking searches, calendar.
import type { Plan, Stop } from "./types";
import { TZ } from "./options";

const enc = encodeURIComponent;

export function mapsLink(stop: Stop): string | null {
  return stop.mapsQuery ? `https://www.google.com/maps/search/?api=1&query=${enc(stop.mapsQuery)}` : null;
}

/** 24-hour "HH:MM" from "6:30 PM". */
export function to24(t: string): string {
  const m = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp])/);
  if (!m) return "19:00";
  let h = Number(m[1]) % 12;
  if (m[3].toLowerCase() === "p") h += 12;
  return `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
}

export function bookingLink(stop: Stop, date: string): { label: string; href: string } | null {
  if (stop.event?.ticketed) return { label: stop.event.source === "ticketmaster" ? "Buy tickets on Ticketmaster" : "Buy tickets", href: stop.event.url };
  if (stop.event) return null; // free event: no booking
  const city = stop.area.split(",").pop()?.trim() ?? "San Diego";
  switch (stop.booking) {
    case "reserve_table":
      return { label: "Find a table on OpenTable", href: `https://www.opentable.com/s?term=${enc(stop.name)}&covers=2&dateTime=${date}T${to24(stop.time)}` };
    case "buy_tickets":
      return { label: "Find tickets", href: `https://www.google.com/search?q=${enc(`${stop.name} ${city} tickets`)}` };
    case "book_activity":
      return { label: "Find booking", href: `https://www.google.com/search?q=${enc(`${stop.name} ${city} book`)}` };
    default:
      return null;
  }
}

const compact = (date: string, time: string) => `${date.replace(/-/g, "")}T${to24(time).replace(":", "")}00`;

function endDate(plan: Plan): string {
  // An end time earlier than the start means the date runs past midnight.
  if (to24(plan.endTime) > to24(plan.startTime)) return plan.date;
  const d = new Date(plan.date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function details(plan: Plan): string {
  return [plan.summary, "", ...plan.stops.map((s) => `${s.time} · ${s.name}${s.area ? ` (${s.area})` : ""}${s.booking === "buy_tickets" ? ` · Tickets: ${s.ticketsBought ? "got ’em" : "not yet"}` : ""}`), "", "Planned with Plotosaurus"].join("\n");
}

export function googleCalendarLink(plan: Plan, title = plan.title): string {
  const dates = `${compact(plan.date, plan.startTime)}/${compact(endDate(plan), plan.endTime)}`;
  const loc = plan.stops[0]?.mapsQuery ?? "";
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${enc(title)}&dates=${dates}&ctz=${enc(TZ)}&details=${enc(details(plan))}&location=${enc(loc)}`;
}

export function icsFile(plan: Plan, uid: string, title = plan.title): string {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Plotosaurus//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}@plotosaurus`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${TZ}:${compact(plan.date, plan.startTime)}`,
    `DTEND;TZID=${TZ}:${compact(endDate(plan), plan.endTime)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(details(plan))}`,
    `LOCATION:${esc(plan.stops[0]?.mapsQuery ?? "")}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

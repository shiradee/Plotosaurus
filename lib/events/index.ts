// Real events on the chosen days, so plans don't have to guess: farmers markets from the County list,
// plus concerts, shows and festivals from Ticketmaster's free Discovery API (when TICKETMASTER_API_KEY is set).
import "server-only";
import type { Slot, StopEvent } from "../types";
import { kvGet, kvPut } from "../kv";
import { MARKETS, MARKET_LIST_URL } from "./markets";

/** One event Claude may use, with an id it refers to (E1, E2, …). */
export interface EventOption extends StopEvent {
  id: string;
  name: string;
  venue: string;
  area: string;
  category: string;
}

const MAX_TICKETED_PER_SLOT = 12;
const MAX_MARKETS_PER_SLOT = 10;
const CACHE_HOURS = 6;
// Downtown San Diego. 40 miles covers most of the county; 90 reaches Orange County, Temecula and the desert
// for planners who said a road trip or any distance is fine.
const CENTER = "32.7157,-117.1611";
export const RADIUS_LOCAL = 40;
export const RADIUS_ROAD_TRIP = 90;

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};
export function prettyTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

/** Start-time windows for each time of day, in minutes. Same as the plan rules: daytime 9 AM–5 PM,
 *  evening 5–11 PM, all day 9 AM–11 PM. Unknown values fall back to all day. */
const WINDOWS: Record<string, readonly [number, number]> = { daytime: [9 * 60, 17 * 60], evening: [17 * 60, 23 * 60], allday: [9 * 60, 23 * 60] };
const windowFor = (slot: Slot) => WINDOWS[slot.time] ?? WINDOWS.allday;

/** Markets open on that date for at least 90 minutes inside the time window. */
function marketsFor(slot: Slot): Omit<EventOption, "id">[] {
  const [y, mo, d] = slot.date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, mo - 1, d, 12)).getUTCDay();
  const [w0, w1] = windowFor(slot);
  const out: Omit<EventOption, "id">[] = [];
  for (const m of MARKETS) {
    if (m.day !== weekday) continue;
    const h = m.hours.find((x) => x.months.includes(mo));
    if (!h) continue;
    const open = Math.max(toMin(h.start), w0);
    const close = Math.min(toMin(h.end), w1);
    if (close - open < 90) continue;
    out.push({
      source: "farmers_market",
      name: m.name,
      venue: m.address,
      area: m.area,
      category: "Farmers market",
      date: slot.date,
      time: prettyTime(h.start),
      endTime: prettyTime(h.end),
      url: MARKET_LIST_URL,
      price: "Free to walk around",
      ticketed: false,
    });
  }
  return out.slice(0, MAX_MARKETS_PER_SLOT);
}

interface TmEvent {
  id: string;
  name: string;
  url?: string;
  dates?: { start?: { localDate?: string; localTime?: string; timeTBA?: boolean; noSpecificTime?: boolean }; status?: { code?: string } };
  classifications?: { segment?: { name?: string }; genre?: { name?: string } }[];
  priceRanges?: { min?: number; max?: number }[];
  _embedded?: { venues?: { name?: string; city?: { name?: string } }[] };
}

// Listings that aren't the event itself.
const NOT_AN_EVENT = /parking|shuttle|suite|upgrade|voucher|add-on|gift card|season ticket|membership/i;

function money(n: number) {
  return `$${Math.round(n)}`;
}

/** Ticketmaster events starting on that date (San Diego time), cached for a few hours per date. */
async function ticketmasterDay(date: string, radius: number): Promise<Omit<EventOption, "id">[]> {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) return [];
  const cacheKey = `tmevents-${date}-${radius}`;
  const cached = await kvGet<{ at: number; events: Omit<EventOption, "id">[] }>(cacheKey).catch(() => null);
  if (cached && Date.now() - cached.at < CACHE_HOURS * 3600_000) return cached.events;

  // Midnight to midnight in San Diego is 07:00 or 08:00 UTC (daylight or standard time). Ask for a range
  // that covers both, then keep only events whose local date matches.
  const next = new Date(Date.parse(date + "T00:00:00Z") + 86400_000).toISOString().slice(0, 10);
  const qs = new URLSearchParams({
    apikey: key,
    latlong: CENTER,
    radius: String(radius),
    unit: "miles",
    startDateTime: `${date}T07:00:00Z`,
    endDateTime: `${next}T09:00:00Z`,
    size: "100",
    sort: "date,asc",
  });
  try {
    const res = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${qs}`, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!res.ok) {
      console.error("ticketmaster", res.status);
      return [];
    }
    const body = (await res.json()) as { _embedded?: { events?: TmEvent[] } };
    const seen = new Set<string>();
    const events: Omit<EventOption, "id">[] = [];
    for (const e of body._embedded?.events ?? []) {
      const start = e.dates?.start;
      if (!start?.localDate || start.localDate !== date || !start.localTime || start.timeTBA || start.noSpecificTime) continue;
      if (["cancelled", "postponed", "rescheduled", "offsale"].includes(e.dates?.status?.code ?? "")) continue;
      if (NOT_AN_EVENT.test(e.name) || !e.url) continue;
      const venue = e._embedded?.venues?.[0];
      const dedupe = `${e.name}|${venue?.name}|${start.localTime}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      const c = e.classifications?.[0];
      const p = e.priceRanges?.[0];
      const price = p?.min != null ? (p.max != null && p.max !== p.min ? `${money(p.min)}–${money(p.max)} per ticket` : `From ${money(p.min)} per ticket`) : "Ticket price varies";
      events.push({
        source: "ticketmaster",
        name: e.name,
        venue: venue?.name ?? "",
        area: venue?.city?.name ?? "San Diego",
        category: [c?.segment?.name, c?.genre?.name].filter((x) => x && x !== "Undefined").join(", ") || "Event",
        date,
        time: prettyTime(start.localTime.slice(0, 5)),
        url: e.url,
        price,
        ticketed: true,
      });
    }
    await kvPut(cacheKey, { at: Date.now(), events }).catch(() => {});
    return events;
  } catch (err) {
    console.error("ticketmaster", err);
    return [];
  }
}

function inWindow(time: string, slot: Slot) {
  const m = time.match(/^(\d{1,2})(?::(\d{2}))?\s*([AP])M$/);
  if (!m) return false;
  const min = ((Number(m[1]) % 12) + (m[3] === "P" ? 12 : 0)) * 60 + Number(m[2] ?? 0);
  const [w0, w1] = windowFor(slot);
  // Leave room for the event itself: nothing that starts in the last hour of the window.
  return min >= w0 && min <= w1 - 60;
}

/** Events for every available slot, numbered E1, E2, … Never throws: no events just means plans work as before. */
export async function eventsFor(slots: Slot[], radius = RADIUS_LOCAL): Promise<EventOption[]> {
  const out: EventOption[] = [];
  const days = [...new Set(slots.map((s) => s.date))];
  const tm = new Map(await Promise.all(days.map(async (d) => [d, await ticketmasterDay(d, radius).catch(() => [])] as const)));
  for (const slot of slots) {
    const ticketed = (tm.get(slot.date) ?? []).filter((e) => inWindow(e.time, slot)).slice(0, MAX_TICKETED_PER_SLOT);
    for (const e of [...marketsFor(slot), ...ticketed]) {
      if (out.some((o) => o.name === e.name && o.date === e.date && o.time === e.time)) continue;
      out.push({ ...e, id: `E${out.length + 1}` });
    }
  }
  return out;
}

/** The event list as Claude sees it. */
export function eventLines(events: EventOption[]): string {
  return events
    .map((e) => {
      const when = e.endTime ? `${e.time} to ${e.endTime}` : e.time;
      const tickets = e.ticketed ? `${e.price}, tickets needed` : `${e.price}, no tickets`;
      return `- ${e.id}: ${e.date}, ${when} · ${e.category} · ${e.name}${e.venue ? ` at ${e.venue}` : ""}, ${e.area} · ${tickets}`;
    })
    .join("\n");
}

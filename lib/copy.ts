import type { DateRecord, Plan, Stop } from "./types";
import { formatDay } from "./options";

/** The same plan on another day. Dated events don't move with it: a stop built on one
 *  switches to its walk-in backup, or keeps the place with a note to check for a new date. */
export function planOnDay(plan: Plan, date: string): Plan {
  const stops = plan.stops.map((s): Stop => {
    const { ticketsBought: _t, ...stop } = s;
    if (!stop.event || stop.event.date === date) return stop;
    if (stop.backup) {
      const b = stop.backup;
      return { ...stop, name: b.name, area: b.area, description: b.description, costEstimate: b.costEstimate, mapsQuery: b.mapsQuery, booking: "walk_in", bookingTip: "", phone: "", event: undefined, backup: undefined };
    }
    return { ...stop, event: undefined, bookingTip: [`This was an event on ${formatDay(stop.event.date)}. Check if it's on again.`, stop.bookingTip].filter(Boolean).join(" ") };
  });
  return { ...plan, date, stops };
}

/** A new date with one plan already chosen, copied from an earlier date. No partner link step and no Claude call. */
export function copyDate(src: DateRecord, plan: Plan, date: string, tokens: { id: string; planner: string; partner: string }): DateRecord {
  const moved = planOnDay(plan, date);
  const now = new Date().toISOString();
  return {
    id: tokens.id,
    createdAt: now,
    mode: "romance",
    plannerToken: tokens.planner,
    partnerToken: tokens.partner,
    setup: { ...src.setup, wantsInput: false, message: "" },
    planner: { ...src.planner, availability: [{ date, time: slotFor(moved) }] },
    plannerBudgetGuess: src.plannerBudgetGuess,
    partner: { status: "not_invited" },
    rounds: [{ createdAt: now, feedbackReasons: [], feedbackText: "", plans: [moved], source: "claude", kind: "options" }],
    chosen: { round: 0, index: 0, reveal: src.chosen?.reveal ?? "full", shareCost: src.chosen?.shareCost, chosenAt: now },
    ownerEmail: src.ownerEmail,
    copiedFrom: src.plannerToken,
    ...(src.demo ? { demo: true } : {}),
  };
}

function slotFor(plan: Plan): "daytime" | "evening" | "allday" {
  const h = (t: string) => { const m = /(\d+):?(\d*)\s*(AM|PM)/i.exec(t); return m ? (+m[1] % 12) + (/pm/i.test(m[3]) ? 12 : 0) : 12; };
  const start = h(plan.startTime), end = h(plan.endTime);
  if (start < 14 && end >= 19) return "allday";
  return start >= 16 ? "evening" : "daytime";
}

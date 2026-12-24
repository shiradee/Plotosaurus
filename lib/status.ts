import type { DateRecord } from "./types";
import { effectiveStatus } from "./merge";
import { formatDay } from "./options";

/** One line on where a date stands, shown in My dates. */
export function statusText(rec: DateRecord) {
  if (rec.chosen) {
    const plan = rec.rounds[rec.chosen.round]?.plans[rec.chosen.index];
    return plan ? `Planned for ${formatDay(plan.date)}` : "Planned";
  }
  if (rec.rounds.length) return "Plans ready to choose from";
  const s = effectiveStatus(rec);
  const them = rec.setup.partnerName;
  if (s === "waiting") return `Waiting for ${them} to respond`;
  if (s === "expired") return `${them} didn't respond in time`;
  if (s === "answered") return `${them} answered. Ready to make plans`;
  if (s === "trusts") return `${them} chose no input. Ready to make plans`;
  return "Ready to make plans";
}

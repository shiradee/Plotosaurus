// Combines the planner's and partner's answers using the spec's rules.
import type { DateRecord, PersonAnswers, Slot, YesNo } from "./types";
import { slotKey } from "./options";

/** Times both people picked. All day overlaps with Daytime or Evening on the same date. */
export function overlap(a: Slot[], b: Slot[]): Slot[] {
  const out = new Map<string, Slot>();
  for (const x of a) for (const y of b) {
    if (x.date !== y.date) continue;
    const time = x.time === y.time ? x.time : x.time === "allday" ? y.time : y.time === "allday" ? x.time : null;
    if (time) { const s = { date: x.date, time }; out.set(slotKey(s), s); }
  }
  return [...out.values()];
}

export interface Combined {
  usesPartner: boolean;
  scales: PersonAnswers["scales"];
  playLevel: number;
  outfit: PersonAnswers["outfit"];
  alcohol: "none" | "ok";
  cannabis: "none" | "ok";
  avoid: string[];
  access: string[];
  food: string[];
  notes: string[];
  hardLimits: string;
  slots: Slot[];
  slotsNote: string;
  budget: number | null;
  overBudgetMax: number | null;
  overBudgetNoLimit: boolean;
}

const uniq = (a: string[]) => [...new Set(a.map((s) => s.trim()).filter(Boolean))];

/** Deadline passed with no answer → status becomes "expired". */
export function effectiveStatus(rec: DateRecord, now = Date.now()) {
  if (rec.partner.status === "waiting" && rec.deadline && now > Date.parse(rec.deadline)) return "expired";
  return rec.partner.status;
}

export function combine(rec: DateRecord): Combined {
  const p = rec.planner;
  const status = effectiveStatus(rec);
  const q = status === "answered" ? rec.partner.answers : undefined;
  const usesPartner = !!q;

  const lower = (a: number, b?: number) => (b === undefined ? a : Math.min(a, b));
  const scales = {
    energy: lower(p.scales.energy, q?.scales.energy),
    risk: lower(p.scales.risk, q?.scales.risk),
    noise: lower(p.scales.noise, q?.scales.noise),
    flavor: lower(p.scales.flavor, q?.scales.flavor),
    // Venue follows the budget, not the more cautious answer.
    venue: q ? Math.round((p.scales.venue + q.scales.venue) / 2) : p.scales.venue,
  };

  const anyNo = (a: YesNo, b?: YesNo) => a === "no" || b === "no";
  const allYes = (a: YesNo, b?: YesNo) => a === "yes" && (b === undefined || b === "yes");

  let slots = p.availability;
  let slotsNote = "";
  if (q && q.availability.length) {
    const both = overlap(p.availability, q.availability);
    if (both.length) slots = both;
    else slotsNote = "No overlapping times, so plans use the planner's times.";
  }

  // Budget rules: the payer's budget; both paying → the lower budget; partner pays → partner's budget, else the planner's guess.
  let budget: number | null = p.budget ?? null;
  const payer = rec.setup.payer;
  if (payer === "them") budget = q?.budget ?? rec.plannerBudgetGuess ?? null;
  if (payer === "both" && q?.budget) budget = Math.min(p.budget ?? q.budget, q.budget);

  return {
    usesPartner,
    scales,
    playLevel: lower(p.playLevel, q?.playLevel),
    outfit: p.outfit,
    alcohol: anyNo(p.alcohol, q?.alcohol) ? "none" : "ok",
    // Cannabis only if everyone who answered says Yes.
    cannabis: allYes(p.cannabis, q?.cannabis) ? "ok" : "none",
    avoid: uniq([...p.avoid, ...(q?.avoid ?? [])]),
    access: uniq([...p.access, ...(q?.access ?? [])]),
    food: uniq([...p.food, ...(q?.food ?? [])]),
    notes: uniq([p.notes, q?.notes ?? ""]),
    hardLimits: rec.partner.hardLimits?.trim() ?? "",
    slots,
    slotsNote,
    budget,
    overBudgetMax: rec.setup.overBudget && (payer === "me" || payer === "undecided") && !rec.setup.overBudgetNoLimit ? rec.setup.overBudgetMax ?? null : null,
    overBudgetNoLimit: rec.setup.overBudget && (payer === "me" || payer === "undecided") && !!rec.setup.overBudgetNoLimit,
  };
}

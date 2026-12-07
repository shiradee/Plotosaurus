// Helpers for the Plottie voice agent: turn what a caller said into a date, and plans into short spoken summaries.
import "server-only";
import { z } from "zod";
import { newToken } from "./store";
import type { DateRecord, Plan } from "./types";

const yesNo = z.enum(["yes", "no", "any"]).catch("any");
const scale = z.coerce.number().int().min(1).max(5).catch(3);
const list = z.array(z.string().max(80)).max(20).catch([]);

/** What Plottie collects on a call. Lenient: anything missing or odd falls back to a default. */
export const VoiceArgs = z.object({
  planner_name: z.string().trim().min(1).max(40),
  partner_name: z.string().trim().min(1).max(40),
  familiarity: z.enum(["just_met", "getting_to_know", "know_well"]).catch("getting_to_know"),
  payer: z.enum(["me", "them", "both", "undecided"]).catch("me"),
  dates: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.enum(["daytime", "evening"]).catch("evening") })).min(1).max(14),
  setting: z.enum(["out", "home", "either"]).catch("out"),
  zip: z.string().max(10).catch(""),
  distance_miles: z.coerce.number().int().min(0).max(200).catch(25),
  regions: z.array(z.enum(["coastal", "stay_sd", "head_east", "road_trip"])).max(4).catch([]),
  sitter: z.boolean().catch(false),
  relaxed_to_active: scale,
  familiar_to_daring: scale,
  quiet_to_lively: scale,
  casual_to_fancy: scale,
  classic_to_unusual: scale,
  outfit: z.enum(["dress_down", "as_you_are", "dress_up", "surprise"]).catch("as_you_are"),
  play_level: z.coerce.number().int().min(0).max(3).catch(1),
  alcohol: yesNo,
  cannabis: yesNo,
  avoid: list,
  access: list,
  food: list,
  notes: z.string().max(500).catch(""),
  request: z.string().max(300).catch(""),
  start_time: z.string().max(20).catch(""),
  duration_hours: z.coerce.number().min(0).max(24).optional().catch(undefined),
  area: z.string().max(80).catch(""),
  budget: z.coerce.number().min(0).max(1000000),
  over_budget_max: z.coerce.number().min(0).max(1000000).optional().catch(undefined),
  over_budget_no_limit: z.boolean().optional().catch(undefined),
});
export type VoiceArgsT = z.infer<typeof VoiceArgs>;

/** The caller's specific asks, written so the planner treats them as requirements. */
function voiceNotes(a: VoiceArgsT): string {
  const parts = [
    a.request && `Specific request (follow it in all three plans): ${a.request}`,
    a.start_time && `Start at ${a.start_time}`,
    a.duration_hours && `About ${a.duration_hours} hours long`,
    a.area && `Area: ${a.area}`,
    a.notes,
  ].filter(Boolean);
  return parts.join(". ").slice(0, 500);
}

export function voiceDate(a: VoiceArgsT, call: { phone?: string; callId?: string }): DateRecord {
  const theyPay = a.payer === "them";
  const over = !theyPay && (a.over_budget_no_limit || (a.over_budget_max ?? 0) > a.budget);
  return {
    id: newToken(9),
    createdAt: new Date().toISOString(),
    mode: "romance",
    plannerToken: newToken(),
    partnerToken: newToken(),
    setup: {
      plannerName: a.planner_name, partnerName: a.partner_name, familiarity: a.familiarity, wantsInput: false, payer: a.payer,
      setting: a.setting, zip: a.zip, distance: a.distance_miles, regions: a.regions, sitter: a.sitter, sitterNote: "",
      overBudget: !!over, overBudgetMax: over && !a.over_budget_no_limit ? a.over_budget_max : undefined, overBudgetNoLimit: over ? a.over_budget_no_limit : undefined,
      showPriceToPartner: false, message: "", deadlineHours: 24,
    },
    planner: {
      scales: { energy: a.relaxed_to_active, risk: a.familiar_to_daring, noise: a.quiet_to_lively, venue: a.casual_to_fancy, flavor: a.classic_to_unusual },
      outfit: a.outfit, playLevel: a.play_level, alcohol: a.alcohol, cannabis: a.cannabis,
      avoid: a.avoid, access: a.access, food: a.food, notes: voiceNotes(a), availability: a.dates,
      budget: theyPay ? undefined : a.budget,
    },
    plannerBudgetGuess: theyPay ? a.budget : undefined,
    partner: { status: "not_invited" },
    rounds: [],
    voice: { ...call, status: "making" },
  };
}

/** A plan as Plottie should say it: short, in order, with travel and cost. */
export function spoken(plan: Plan, n: number) {
  return {
    option: n,
    title: plan.title,
    when: `${plan.date}, ${plan.startTime} to ${plan.endTime}`,
    stops: plan.stops.map((s) => ({
      time: s.time,
      name: s.name,
      area: s.area,
      travel_from_previous: s.travelFromPrevious ?? "",
      cost: s.costEstimate,
      needs_booking: s.booking === "reserve_table" || s.booking === "buy_tickets" || s.booking === "book_activity",
    })),
    total: plan.totalEstimate,
    over_budget: plan.isOverBudget ? plan.overBudgetReason || "Yes" : "",
  };
}

// Builds one new plan from stops the planner picked across earlier options ("Your mix").
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { DateRecord, Plan, Round, Stop, StopRef } from "./types";
import { combine } from "./merge";
import { costUsd, planModel } from "./spend";
import { PlanSchema, clean, describe, withEvents } from "./generate";

export { MAX_MIXES, MAX_MIX_STOPS, MIN_MIX_STOPS } from "./mix-limits";

export interface PickedStop {
  ref: StopRef;
  stop: Stop;
  plan: Plan;
}

/** Looks up the picked stops. Returns null if any reference is out of range or points at a mix. */
export function resolvePicks(rec: DateRecord, refs: StopRef[]): PickedStop[] | null {
  const out: PickedStop[] = [];
  const seen = new Set<string>();
  for (const ref of refs) {
    const round = rec.rounds[ref.round];
    const plan = round?.plans[ref.plan];
    const stop = plan?.stops[ref.stop];
    if (!round || round.kind === "mix" || !plan || !stop) return null;
    const key = `${ref.round}-${ref.plan}-${ref.stop}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ref, stop, plan });
  }
  return out;
}

const SYSTEM = `You put together one single-day date plan in San Diego County for Plotosaurus, a free date-planning web app. The planner picked stops from different plan options and wants them joined into one plan.

Rules:
- Keep every picked stop: same place, same name, same mapsQuery, same phone, same booking type. You may shorten or reword the description so it fits the new plan.
- Put the stops in an order that makes sense for the day (for example activity, then dinner, then dessert), unless the planner's note asks for an order.
- Use one date from the available times list. Prefer a date one of the picked stops was already planned for. Set new start times so stops don't overlap, every place is open at its time on that day of the week, and travel between stops is realistic. Fill travelFromPrevious for every stop after the first.
- If two picked stops do the same job (for example two dinners), keep both only if the planner's note says so; otherwise keep both but space them and say in the summary that it is a lot of food. Never drop a picked stop.
- If there is a gap of more than about an hour, you may add one short free stop close by (a walk, a viewpoint or a park) to fill it. Add nothing else.
- Each availability line gives the sunset time. Time any sunset stop to start 20 to 30 minutes before it, and don't plan outdoor views after dark.
- Hard filters (accessibility, food, things to avoid, hard limits, alcohol) still apply. If a picked stop breaks one, keep it and say so plainly in its bookingTip.
- Recalculate totalEstimate as the sum of the stops. Set isOverBudget if the total goes over the budget, with a plain overBudgetReason.
- Title: descriptive, what happens, no puns. Summary: one sentence. Keep play prompts and conversation prompts in the same style and play level.
- Write in plain, descriptive language. No marketing tone, no exclamation marks. Refer to people by name and never assume gender.`;

function picksText(picks: PickedStop[]): string {
  return picks
    .map((p, i) => {
      const s = p.stop;
      return `${i + 1}. ${s.name} (${s.kind}, ${s.area}). Was planned for ${p.plan.date} at ${s.time} in "${p.plan.title}". ${s.description} Cost: ${s.costEstimate || "unknown"}. Booking: ${s.booking}${s.bookingTip ? `; tip: ${s.bookingTip}` : ""}. mapsQuery: ${s.mapsQuery || "(none)"}. phone: ${s.phone || "(none)"}. Play prompt: ${s.playPrompt || "(none)"}${s.event ? `. This is a dated event: it happens only on ${s.event.date} at ${s.event.time}${s.event.endTime ? ` to ${s.event.endTime}` : ""}, so the plan must use that date and time` : ""}`;
    })
    .join("\n");
}

export async function makeMix(rec: DateRecord, picks: PickedStop[], note = ""): Promise<Round> {
  const base = { createdAt: new Date().toISOString(), feedbackReasons: [], feedbackText: note, kind: "mix" as const, mixedFrom: picks.map((p) => p.ref) };

  if (!process.env.ANTHROPIC_API_KEY || rec.demo) {
    return { ...base, plans: [sampleMix(picks)], source: "sample" };
  }

  const c = combine(rec);
  const model = planModel();
  const fallback = model.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };
  const client = new Anthropic();
  const started = Date.now();
  const response = await client.beta.messages.parse({
    model,
    max_tokens: 8000,
    ...fallback,
    output_config: { effort: "low", format: betaZodOutputFormat(PlanSchema) },
    system: SYSTEM,
    messages: [{
      role: "user",
      content: `${describe(rec, c)}\n\nPicked stops (keep all of them)\n${picksText(picks)}\n\nPlanner's note: ${note.trim() || "none"}\n\nPut these stops together into one plan.`,
    }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) throw new Error("Couldn't put these stops together. Please try again.");
  const plan = carryOver(withEvents(clean(response.parsed_output), []), picks);
  const { input_tokens, output_tokens } = response.usage;
  const usage = { model: response.model, inputTokens: input_tokens, outputTokens: output_tokens, costUsd: costUsd(response.model, input_tokens, output_tokens), seconds: Math.round((Date.now() - started) / 1000) };
  return { ...base, plans: [plan], source: "claude", usage };
}

/** Picked stops keep their event facts and backup from the original plan; Claude's new backup is used only when there was none. */
function carryOver(plan: Plan, picks: PickedStop[]): Plan {
  return {
    ...plan,
    stops: plan.stops.map((s) => {
      const from = picks.find((p) => p.stop.name === s.name)?.stop;
      if (!from) return s;
      const event = from.event && from.event.date === plan.date ? from.event : undefined;
      return {
        ...s,
        ...(event ? { event, booking: from.booking } : {}),
        ...(from.backup ? { backup: from.backup } : {}),
      };
    }),
  };
}

/** Demo and no-key fallback: joins the stops in time order on the first stop's day, without checking travel. */
function sampleMix(picks: PickedStop[]): Plan {
  const minutes = (t: string) => {
    const m = t.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!m) return 0;
    return ((+m[1] % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + +m[2];
  };
  const fmt = (n: number) => `${((Math.floor(n / 60) + 11) % 12) + 1}:${String(n % 60).padStart(2, "0")} ${n >= 720 ? "PM" : "AM"}`;
  const sorted = [...picks].sort((a, b) => minutes(a.stop.time) - minutes(b.stop.time));
  let t = minutes(sorted[0].stop.time);
  const stops = sorted.map((p, i) => {
    if (i > 0) t = Math.max(t + 90, minutes(p.stop.time));
    return { ...p.stop, time: fmt(t), travelFromPrevious: i > 0 ? "Check travel time in Google Maps" : "" };
  });
  const first = sorted[0].plan;
  // Sum each stop's "$60–80" style estimate; "Free" counts as 0.
  let lo = 0, hi = 0;
  for (const p of picks) {
    const n = (p.stop.costEstimate.match(/\d[\d,]*/g) ?? []).map((x) => +x.replace(/,/g, ""));
    lo += n[0] ?? 0;
    hi += n[1] ?? n[0] ?? 0;
  }
  return {
    title: stops.map((s) => s.name).join(", then "),
    summary: "Your picked stops joined in time order.",
    date: first.date,
    startTime: stops[0].time,
    endTime: fmt(t + 90),
    costLevel: Math.max(...picks.map((p) => p.plan.costLevel)),
    totalEstimate: lo === hi ? `$${lo} for two` : `$${lo}–${hi} for two`,
    isOverBudget: false,
    overBudgetReason: "",
    stops,
    connectionPrompts: first.connectionPrompts,
    shoppingList: [...new Set(picks.flatMap((p) => p.plan.shoppingList))],
    travelNote: "",
  };
}

// Custom function for Plottie: "get_date_options". Returns the 3 plans once they're ready.
import { NextResponse } from "next/server";
import { verifyRetell } from "@/lib/retell";
import { findByToken } from "@/lib/store";
import { kvGet } from "@/lib/kv";
import { newPlanCode, sayCode } from "@/lib/plancode";
import { spoken } from "@/lib/voice";

export const maxDuration = 60;

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRetell(raw, req.headers.get("x-retell-signature"))) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  let planId = "";
  let callId = "";
  try { const b = JSON.parse(raw); planId = String(b?.args?.plan_id ?? b?.plan_id ?? ""); callId = String(b?.call?.call_id ?? ""); } catch {}
  let rec = planId ? await findByToken(planId, "planner") : null;
  // If the agent lost or invented the plan_id, fall back to the plan started on this call.
  if (!rec && callId) {
    const started = await kvGet<{ planId: string }>(`voicecall-${callId}`);
    if (started) rec = await findByToken(started.planId, "planner");
  }
  if (!rec) return NextResponse.json({ result: "No plans have been started on this call yet. Call start_date_plans first." });
  // Wait up to about 20 seconds for plans, so Plottie checks less often and talks less.
  for (let i = 0; i < 10 && !rec.rounds.length && rec.voice?.status !== "failed"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    rec = (await findByToken(rec.plannerToken, "planner")) ?? rec;
  }
  if (rec.voice?.status === "failed") {
    return NextResponse.json({ status: "failed", result: "Making plans failed. Apologize, and suggest they try again at plotosaur dot u s. You cannot text or email from here." });
  }
  const round = rec.rounds.filter((r) => r.kind !== "mix").at(-1);
  if (!round) return NextResponse.json({ status: "not_ready", result: "Not ready yet. Hum a little tune or say one short, different line (not \"Almost there\" again), then call get_date_options again. Don't ask new questions." });
  const started = callId ? await kvGet<{ planId: string; code?: string }>(`voicecall-${callId}`) : null;
  const code = started?.planId === rec.plannerToken && started.code ? started.code : await newPlanCode(rec.plannerToken);
  if (rec.voice?.recognized) {
    return NextResponse.json({
      status: "ready",
      emailed: !!rec.voice.emailed,
      result: `Present option 1 only, in 3 or 4 sentences: the time span, each stop by name with travel time between stops, and the total. For sit-down meals, say the estimate assumes a shared appetizer and an entree and a drink each. Offer the next option only when the caller asks. This caller is recognized by their phone number. When the caller picks one, or the call is ending, say: \"${rec.voice.emailed ? "An email with all three options and booking links should be waiting for you. They're also saved under My dates on plotosaur dot u s." : "All three options are saved under My dates on plotosaur dot u s."}\" Never say you can't email or text them. Never read a web address or an email address.`,
      options: round.plans.map((p, i) => spoken(p, i + 1)),
    });
  }
  return NextResponse.json({
    status: "ready",
    plan_code: sayCode(code),
    result: `Present option 1 only, in 3 or 4 sentences: the time span, each stop by name with travel time between stops, and the total. For sit-down meals, say the estimate assumes a shared appetizer and an entree and a drink each. Offer the next option only when the caller asks. When the caller picks one, or the call is ending, never read a web address. Instead say: \"To see your plan with booking links, go to plotosaur dot u s slash code and enter ${sayCode(code)}.\" Say the code slowly, then repeat it once.`,
    options: round.plans.map((p, i) => spoken(p, i + 1)),
  });
}

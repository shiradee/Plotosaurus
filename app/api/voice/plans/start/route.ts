// Custom function for Plottie: "start_date_plans". Saves the caller's answers as a date and starts making 3 plans.
// Returns at once with a plan_id; plans are ready about 20 seconds later (see /api/voice/plans/get).
import { NextResponse, after } from "next/server";
import { verifyRetell } from "@/lib/retell";
import { VoiceArgs, voiceDate } from "@/lib/voice";
import { findByToken, saveDate } from "@/lib/store";
import { makePlans } from "@/lib/generate";
import { bumpStat, countPersonRound, recordSpend, spendBlock } from "@/lib/spend";

export const maxDuration = 300;

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRetell(raw, req.headers.get("x-retell-signature"))) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  let body: { args?: unknown; call?: { call_id?: string; from_number?: string } } = {};
  try { body = JSON.parse(raw); } catch {}
  const parsed = VoiceArgs.safeParse(body.args ?? body);
  if (!parsed.success) {
    const missing = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].join(", ");
    return NextResponse.json({ result: `Some details are missing or unclear: ${missing}. Ask the caller for them, then try again.` });
  }
  const phone = body.call?.from_number;
  const who = `voice:${phone ?? body.call?.call_id ?? "web"}`;
  const block = await spendBlock(who);
  if (block) {
    return NextResponse.json({ result: "Plotosaurus can't make more plans today. Tell the caller their answers can't be saved by phone right now, and to try again tomorrow or use plotosaur.us." });
  }
  const rec = voiceDate(parsed.data, { phone, callId: body.call?.call_id });
  await saveDate(rec);
  await bumpStat("realDates").catch(() => {});

  after(async () => {
    const fresh = (await findByToken(rec.plannerToken, "planner")) ?? rec;
    try {
      const round = await makePlans(fresh);
      if (round.usage) {
        await recordSpend(round.usage.costUsd).catch(() => {});
        await countPersonRound(who).catch(() => {});
      }
      fresh.rounds.push(round);
      fresh.voice = { ...fresh.voice, status: "ready" };
    } catch (e) {
      console.error("voice plans", e);
      fresh.voice = { ...fresh.voice, status: "failed" };
    }
    await saveDate(fresh);
  });

  return NextResponse.json({
    result: "Plans are being made. They take about 20 seconds. While you wait, ask the caller one short, friendly question, then call get_date_options with this plan_id.",
    plan_id: rec.plannerToken,
  });
}

// Custom function for Plottie: "start_date_plans". Saves the caller's answers as a date and starts making 3 plans.
// Returns at once with a plan_id; plans are ready about 20 seconds later (see /api/voice/plans/get).
import { NextResponse, after } from "next/server";
import { verifyRetell } from "@/lib/retell";
import { VoiceArgs, voiceDate } from "@/lib/voice";
import { findByToken, saveDate } from "@/lib/store";
import { makePlans } from "@/lib/generate";
import { kvGet, kvPut } from "@/lib/kv";
import { newPlanCode } from "@/lib/plancode";
import { emailForPhone } from "@/lib/phone";
import { addUserDate, origin } from "@/lib/auth";
import { plansEmail, sendEmail } from "@/lib/email";
import { formatDay } from "@/lib/options";
import { bumpStat, countPersonRound, recordSpend, spendBlock } from "@/lib/spend";

export const maxDuration = 300;

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRetell(raw, req.headers.get("x-retell-signature"))) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  let body: { args?: unknown; call?: { call_id?: string; from_number?: string } } = {};
  try { body = JSON.parse(raw); } catch {}
  // Retell normally sends { name, args, call }. Accept args as an object or a JSON string, or args-only payloads.
  let args: unknown = body.args ?? body;
  if (typeof args === "string") { try { args = JSON.parse(args); } catch {} }
  console.log("voice start: received keys", Object.keys(body).join(","), "| arg keys", args && typeof args === "object" ? Object.keys(args).join(",") : typeof args);
  const parsed = VoiceArgs.safeParse(args);
  if (!parsed.success) {
    console.warn("voice start: invalid args", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    const missing = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].join(", ");
    return NextResponse.json({ result: `Some details are missing or unclear: ${missing}. Ask the caller for them, then try again.` });
  }
  const phone = body.call?.from_number;
  const callId = body.call?.call_id;
  // Retell may repeat a tool call (for example when its model stream restarts). One call makes one date.
  const already = callId ? await kvGet<{ planId: string }>(`voicecall-${callId}`) : null;
  if (already) {
    console.log("voice start: repeat call, reusing plan", callId);
    return NextResponse.json({
      result: `Plans are already being made for this call. Do not call start_date_plans again. Call get_date_options with plan_id "${already.planId}".`,
      plan_id: already.planId,
    });
  }
  const who = `voice:${phone ?? body.call?.call_id ?? "web"}`;
  const block = await spendBlock(who);
  if (block) {
    return NextResponse.json({ result: "Plotosaurus can't make more plans today. Tell the caller their answers can't be saved by phone right now, and to try again tomorrow or use plotosaur.us." });
  }
  const rec = voiceDate(parsed.data, { phone, callId });
  // Callers who linked this number on My dates get the date saved to their account and the plans emailed.
  const email = await emailForPhone(phone).catch(() => null);
  if (email) {
    rec.ownerEmail = email;
    rec.voice = { ...rec.voice, recognized: true };
  }
  await saveDate(rec);
  if (email) await addUserDate(email, rec).catch(() => {});
  const plansUrl = `${await origin()}/p/${rec.plannerToken}`;
  const code = await newPlanCode(rec.plannerToken);
  if (callId) await kvPut(`voicecall-${callId}`, { planId: rec.plannerToken, code });
  console.log("voice start: plans started", callId ?? "no call id");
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
      if (email && round.plans.length) {
        const { heading, text, html } = plansEmail({
          plannerName: fresh.setup.plannerName,
          partnerName: fresh.setup.partnerName,
          url: plansUrl,
          plans: round.plans.map((p) => ({
            title: p.title, day: formatDay(p.date), when: `${p.startTime} to ${p.endTime}`, total: p.totalEstimate,
            stops: p.stops.map((st) => ({ time: st.time, name: st.name, area: st.area, travel: st.travelFromPrevious, cost: st.costEstimate })),
          })),
        });
        fresh.voice.emailed = await sendEmail({ to: email, subject: heading, text, html }).catch(() => false);
      }
    } catch (e) {
      console.error("voice plans", e);
      fresh.voice = { ...fresh.voice, status: "failed" };
    }
    await saveDate(fresh);
  });

  return NextResponse.json({
    result: `Plans are being made. They take about 20 seconds. While you wait, ask the caller one short, friendly question, then call get_date_options with plan_id "${rec.plannerToken}".`,
    plan_id: rec.plannerToken,
  });
}

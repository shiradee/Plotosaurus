import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";
import { MAX_MIXES, MAX_MIX_STOPS, MIN_MIX_STOPS, makeMix, resolvePicks } from "@/lib/mix";
import { clientIp, recordSpend, spendBlock } from "@/lib/spend";

export const maxDuration = 120;
const Ref = z.object({ round: z.number().int().min(0), plan: z.number().int().min(0), stop: z.number().int().min(0) });
const Body = z.object({ stops: z.array(Ref).min(MIN_MIX_STOPS).max(MAX_MIX_STOPS), note: z.string().max(300).default("") });

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (rec.chosen) return NextResponse.json({ error: "A plan is already chosen for this date." }, { status: 409 });
  if (rec.rounds.filter((r) => r.kind === "mix").length >= MAX_MIXES) {
    return NextResponse.json({ error: `You can make up to ${MAX_MIXES} mixes for one date. Choose one of them, or start a new plan.` }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: `Pick ${MIN_MIX_STOPS} to ${MAX_MIX_STOPS} stops to make a mix.` }, { status: 400 });
  const picks = resolvePicks(rec, parsed.data.stops);
  if (!picks || picks.length < MIN_MIX_STOPS) return NextResponse.json({ error: "One of those stops isn't available. Refresh the page and try again." }, { status: 400 });

  const ip = clientIp(req);
  if (!rec.demo) {
    const block = await spendBlock(ip);
    if (block) {
      return NextResponse.json({
        limit: block,
        error: block === "daily"
          ? "Plotosaurus has made all the plans it can for today. Mixes open again at midnight Pacific time. Your options are saved."
          : "You've made the most plans allowed in one day. Your options are saved, so come back tomorrow.",
      }, { status: 429 });
    }
  }
  try {
    const round = await makeMix(rec, picks, parsed.data.note);
    // Counts toward the daily spend cap, not the per-person round limit: a mix is one small plan.
    if (round.usage) await recordSpend(round.usage.costUsd).catch((e) => console.error("spend", e));
    rec.rounds.push(round);
    await saveDate(rec);
    return NextResponse.json({ ok: true, round: rec.rounds.length - 1 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Couldn't put these stops together this time. Please try again." }, { status: 502 });
  }
}

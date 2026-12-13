import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";
import { makePlans } from "@/lib/generate";
import { clientIp, countPersonRound, recordSpend, spendBlock } from "@/lib/spend";

export const maxDuration = 300;
const MAX_ROUNDS = 6;
const Body = z.object({ reasons: z.array(z.string().max(40)).max(10).default([]), text: z.string().max(400).default("") });

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (rec.rounds.filter((r) => r.kind !== "mix").length >= MAX_ROUNDS) {
    return NextResponse.json({ error: "You've reached the limit of option rounds for this date. Start a new plan to keep going." }, { status: 429 });
  }
  const ip = clientIp(req);
  if (!rec.demo) {
    const block = await spendBlock(ip);
    if (block) {
      return NextResponse.json({
        limit: block,
        error: block === "daily"
          ? "Plotosaurus has made all the plans it can for today. New plans open again at midnight Pacific time. Your answers are saved, so come back tomorrow and tap Make plans."
          : "You've made the most plans allowed in one day. Your answers are saved, so come back tomorrow and tap Make plans.",
      }, { status: 429 });
    }
  }
  const body = Body.parse(await req.json().catch(() => ({})));
  try {
    const round = await makePlans(rec, body.reasons, body.text);
    if (round.usage) {
      await recordSpend(round.usage.costUsd).catch((e) => console.error("spend", e));
      await countPersonRound(ip).catch(() => {});
    }
    rec.rounds.push(round);
    await saveDate(rec);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Couldn't make plans this time. Please try again." }, { status: 502 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";

const Body = z.object({ round: z.number().int().min(0), index: z.number().int().min(0).max(2), reveal: z.enum(["full", "hints"]), shareCost: z.boolean().optional() });

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !rec.rounds[parsed.data.round]?.plans[parsed.data.index]) {
    return NextResponse.json({ error: "That option isn't available." }, { status: 400 });
  }
  rec.chosen = { ...parsed.data, shareCost: rec.setup.payer === "them" && !!parsed.data.shareCost, chosenAt: new Date().toISOString() };
  await saveDate(rec);
  return NextResponse.json({ ok: true });
}

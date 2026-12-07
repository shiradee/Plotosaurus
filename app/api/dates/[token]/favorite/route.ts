// Star or unstar a date on My dates. The planner link is the proof of ownership.
import { NextResponse } from "next/server";
import { findByToken, saveDate } from "@/lib/store";

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { favorite?: unknown };
  rec.favorite = body.favorite === true;
  await saveDate(rec);
  return NextResponse.json({ ok: true, favorite: rec.favorite });
}

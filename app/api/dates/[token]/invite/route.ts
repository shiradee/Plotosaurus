// "Add to calendar": emails the planner a calendar invite that Plotosaurus can update later.
import { NextResponse } from "next/server";
import { findByToken } from "@/lib/store";
import { sendInvite } from "@/lib/invite";

export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec?.chosen) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (!rec.ownerEmail) return NextResponse.json({ error: "Save this date with your email first." }, { status: 400 });
  const sent = await sendInvite(rec, { force: true });
  if (!sent) return NextResponse.json({ error: "We couldn't send the invite. Please try again, or use the Google or Apple option." }, { status: 502 });
  return NextResponse.json({ ok: true });
}

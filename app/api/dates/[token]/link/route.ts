// "Send the link" screen: saves the planner's message and response deadline, after the link exists.
// Separate from ../invite, which emails the planner a calendar invite.
import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";

const Body = z.object({
  message: z.string().max(500),
  deadlineHours: z.union([z.literal(4), z.literal(24), z.literal(48)]),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the message and deadline." }, { status: 400 });
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (effectiveStatus(rec) !== "waiting") return NextResponse.json({ error: "The link is no longer open." }, { status: 400 });
  const { message, deadlineHours } = parsed.data;
  rec.setup.message = message.trim();
  // Only a new choice moves the deadline, so editing the message can't undo an extension.
  // It counts from now, so a short deadline on an older link can't already be over.
  if (deadlineHours !== rec.setup.deadlineHours) {
    rec.setup.deadlineHours = deadlineHours;
    rec.deadline = new Date(Date.now() + deadlineHours * 3600_000).toISOString();
  }
  await saveDate(rec);
  return NextResponse.json({ ok: true, deadline: rec.deadline });
}

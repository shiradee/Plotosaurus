import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";

const Body = z.object({
  message: z.string().max(500),
  deadlineHours: z.union([z.literal(4), z.literal(24), z.literal(48)]),
});

/** The planner sets the message and response deadline on the share screen, after the link exists. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the message and deadline." }, { status: 400 });
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (effectiveStatus(rec) !== "waiting") return NextResponse.json({ error: "The link is no longer open." }, { status: 400 });
  rec.setup.message = parsed.data.message.trim();
  rec.setup.deadlineHours = parsed.data.deadlineHours;
  rec.deadline = new Date(Date.parse(rec.createdAt) + parsed.data.deadlineHours * 3600_000).toISOString();
  await saveDate(rec);
  return NextResponse.json({ ok: true, deadline: rec.deadline });
}

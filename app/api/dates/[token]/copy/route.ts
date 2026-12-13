// "Reuse this date": copies one plan (the chosen one or any option) into a new date, with a new person and day, already chosen.
import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, newToken, saveDate } from "@/lib/store";
import { addUserDate, currentEmail } from "@/lib/auth";
import { copyDate } from "@/lib/copy";

const Body = z.object({
  round: z.number().int().min(0),
  index: z.number().int().min(0).max(2),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  partnerName: z.string().trim().min(1).max(40).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const src = await findByToken(token, "planner");
  if (!src) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const plan = parsed.success ? src.rounds[parsed.data.round]?.plans[parsed.data.index] : undefined;
  if (!parsed.success || !plan) return NextResponse.json({ error: "That plan isn't available." }, { status: 400 });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  if (parsed.data.date < today) return NextResponse.json({ error: "Pick today or a later day." }, { status: 400 });

  const rec = copyDate(src, plan, parsed.data.date, { id: newToken(9), planner: newToken(), partner: newToken() });
  if (parsed.data.partnerName) rec.setup.partnerName = parsed.data.partnerName;
  const email = await currentEmail();
  if (email && (!src.ownerEmail || src.ownerEmail === email)) rec.ownerEmail = email;
  await saveDate(rec);
  if (rec.ownerEmail) await addUserDate(rec.ownerEmail, rec);
  return NextResponse.json({ plannerToken: rec.plannerToken });
}

// "Did you get the tickets?" The planner buys tickets themselves (Plottie never calls ticket stops) and tells us.
import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";
import { sendInvite } from "@/lib/invite";

const Body = z.object({ stop: z.number().int().min(0).max(5), status: z.enum(["bought", "not_yet", "new_option", "backup"]) });

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec?.chosen) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const plan = rec.rounds[rec.chosen.round].plans[rec.chosen.index];
  const stop = parsed.success ? plan.stops[parsed.data.stop] : undefined;
  if (!parsed.success || !stop || stop.booking !== "buy_tickets") return NextResponse.json({ error: "This stop doesn't need tickets." }, { status: 400 });
  if (parsed.data.status === "backup" && !stop.backup) return NextResponse.json({ error: "This stop has no backup." }, { status: 400 });
  rec.tickets = [...(rec.tickets ?? []).filter((t) => t.stop !== parsed.data.stop), { ...parsed.data, at: new Date().toISOString() }];
  await saveDate(rec);
  // A switch to the backup changes the place, so the calendar invite gets an update.
  if (rec.calendarInvite && parsed.data.status === "backup") await sendInvite(rec, { force: true });
  return NextResponse.json({ ok: true });
}

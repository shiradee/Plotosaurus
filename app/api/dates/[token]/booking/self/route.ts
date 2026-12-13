// "Did you book it?" The planner booked a stop themselves and tells us the time.
import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";
import { sendInvite } from "@/lib/invite";
import { isActive } from "@/lib/booking-shared";

const Body = z.object({ stop: z.number().int().min(0).max(5), time: z.string().regex(/^\d{1,2}:\d{2}\s?[AaPp][Mm]$/) });

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec?.chosen) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const plan = rec.rounds[rec.chosen.round].plans[rec.chosen.index];
  const stop = parsed.success ? plan.stops[parsed.data.stop] : undefined;
  if (!parsed.success || !stop) return NextResponse.json({ error: "Enter the time like 7:00 PM." }, { status: 400 });
  if ((rec.bookings ?? []).some((b) => b.stop === parsed.data.stop && (isActive(b) || b.status === "booked"))) {
    return NextResponse.json({ error: "This stop is already booked or Plottie is booking it." }, { status: 400 });
  }
  const time = parsed.data.time.trim().toUpperCase().replace(/\s*(AM|PM)$/, " $1");
  rec.bookings = [...(rec.bookings ?? []), {
    id: crypto.randomUUID().slice(0, 12), stop: parsed.data.stop, venue: stop.name, phone: "", partySize: 2, date: plan.date, time,
    flexMinutes: 0, name: rec.setup.plannerName, notes: "", patio: "unknown", status: "booked", createdAt: new Date().toISOString(),
    attempts: [], result: { bookedTime: time }, bookedBy: "planner", emailed: true,
  }];
  await saveDate(rec);
  if (rec.calendarInvite) await sendInvite(rec); // moves the event only if the time changed
  return NextResponse.json({ ok: true });
}

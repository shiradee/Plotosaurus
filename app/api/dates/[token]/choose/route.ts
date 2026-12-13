import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken, saveDate } from "@/lib/store";
import { canPickAnother } from "@/lib/booking-shared";

const Body = z.object({ round: z.number().int().min(0), index: z.number().int().min(0).max(2), reveal: z.enum(["full", "hints"]), shareCost: z.boolean().optional() });

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !rec.rounds[parsed.data.round]?.plans[parsed.data.index]) {
    return NextResponse.json({ error: "That option isn't available." }, { status: 400 });
  }
  const { round, index } = parsed.data;
  const switching = !!rec.chosen && (rec.chosen.round !== round || rec.chosen.index !== index);
  if (switching) {
    // Switching from the options view: same rule as "Pick another plan".
    if (!canPickAnother(rec)) return NextResponse.json({ error: "This plan has a reservation or a calendar invite, so it can't be swapped here." }, { status: 400 });
    rec.tickets = [];
    rec.bookings = [];
  }
  rec.chosen = { ...parsed.data, shareCost: rec.setup.payer === "them" && !!parsed.data.shareCost, chosenAt: new Date().toISOString() };
  await saveDate(rec);
  return NextResponse.json({ ok: true });
}

/** "Pick another plan": un-chooses the plan. Only while nothing is booked, being booked, or in the planner's calendar. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec?.chosen) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (!canPickAnother(rec)) return NextResponse.json({ error: "This plan has a reservation or a calendar invite, so it can't be swapped here." }, { status: 400 });
  rec.chosen = undefined;
  rec.tickets = [];
  rec.bookings = [];
  await saveDate(rec);
  return NextResponse.json({ ok: true });
}


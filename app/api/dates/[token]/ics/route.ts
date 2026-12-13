import { findByToken } from "@/lib/store";
import { icsFile } from "@/lib/links";
import { planWithBookings } from "@/lib/booking-shared";

// Calendar file for the chosen plan. Works with either person's token.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = (await findByToken(token, "planner")) ?? (await findByToken(token, "partner"));
  if (!rec?.chosen) return new Response("Not found", { status: 404 });
  const plan = planWithBookings(rec.rounds[rec.chosen.round].plans[rec.chosen.index], rec.bookings, rec.tickets);
  const isPartner = rec.partnerToken === token;
  const title = isPartner && rec.chosen.reveal === "hints" ? `Date with ${rec.setup.plannerName}` : plan.title;
  return new Response(icsFile(plan, rec.id, title), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="plotosaurus-date.ics"` },
  });
}

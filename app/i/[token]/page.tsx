import { notFound } from "next/navigation";
import { findByToken } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";
import PartnerFlow, { type PartnerView } from "@/components/PartnerFlow";
import { isOutside, planWithBookings } from "@/lib/booking-shared";

export const dynamic = "force-dynamic";
export const metadata = { title: "You're invited · Plotosaurus", robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "partner");
  if (!rec) notFound();

  // Only what the partner is allowed to see. Never the planner's budget or answers.
  const chosenPlan = rec.chosen ? planWithBookings(rec.rounds[rec.chosen.round].plans[rec.chosen.index], rec.bookings, rec.tickets) : null;
  const outside = (rec.bookings ?? []).some(isOutside); // a patio table: tell them to bring a layer
  // The partner sees prices only when they affect their own finances: always when splitting the bill,
  // and when the partner is paying if the planner chose to include the estimate.
  const shareCost = rec.setup.payer === "both" || (rec.setup.payer === "them" && !!rec.chosen?.shareCost);
  const view: PartnerView = {
    token,
    plannerName: rec.setup.plannerName,
    partnerName: rec.setup.partnerName,
    message: rec.setup.message,
    deadline: rec.deadline ?? null,
    status: effectiveStatus(rec),
    asksBudget: rec.setup.payer === "them" || rec.setup.payer === "both",
    payer: rec.setup.payer,
    familiarity: rec.setup.familiarity,
    chosen: chosenPlan
      ? rec.chosen!.reveal === "full"
        ? {
            reveal: "full",
            plan: {
              ...chosenPlan,
              totalEstimate: shareCost ? chosenPlan.totalEstimate : "",
              isOverBudget: false,
              overBudgetReason: "",
              stops: chosenPlan.stops.map((s) => ({ ...s, phone: "", costEstimate: shareCost ? s.costEstimate : "" })),
            },
            outside,
          }
        : { reveal: "hints", outside, date: chosenPlan.date, startTime: chosenPlan.startTime, endTime: chosenPlan.endTime, outfit: rec.planner.outfit, setting: chosenPlan.stops.every((s) => s.kind === "home") ? "home" : "out", cost: shareCost ? chosenPlan.totalEstimate : "" }
      : null,
    icsUrl: `/api/dates/${token}/ics`,
  };
  return <PartnerFlow view={view} />;
}

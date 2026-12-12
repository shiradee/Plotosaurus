import { notFound } from "next/navigation";
import { findByToken } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";
import PlannerHub from "@/components/PlannerHub";
import { currentEmail, origin as siteOrigin } from "@/lib/auth";
import { bookingAllowedFor, bookingConfigured } from "@/lib/booking";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your date · Plotosaurus", robots: { index: false } };

export default async function PlannerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) notFound();
  const origin = await siteOrigin();
  const email = await currentEmail();
  const saved = !!rec.ownerEmail && (!email || email === rec.ownerEmail);
  const canCall = !!rec.demo || (bookingConfigured() && !!email && email === rec.ownerEmail && bookingAllowedFor(email));
  return <PlannerHub canCall={canCall} rec={rec} status={effectiveStatus(rec)} partnerUrl={`${origin}/i/${rec.partnerToken}`} icsUrl={`/api/dates/${token}/ics`} saved={saved} />;
}

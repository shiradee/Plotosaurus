import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { findByToken } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";
import PlannerHub from "@/components/PlannerHub";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your date · Plotosaurus", robots: { index: false } };

export default async function PlannerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) notFound();
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const origin = `${proto}://${h.get("host")}`;
  return <PlannerHub rec={rec} status={effectiveStatus(rec)} partnerUrl={`${origin}/i/${rec.partnerToken}`} icsUrl={`/api/dates/${token}/ics`} />;
}

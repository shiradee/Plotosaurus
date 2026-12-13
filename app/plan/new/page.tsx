import PlannerWizard from "@/components/PlannerWizard";

export const metadata = { title: "Plan a date · Plotosaurus" };

export default async function NewPlan({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  return <PlannerWizard needsInviteCode={!!process.env.PLANNER_INVITE_CODE} startInDemo={demo === "1"} />;
}

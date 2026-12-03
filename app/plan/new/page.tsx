import PlannerWizard from "@/components/PlannerWizard";

export const metadata = { title: "Plan a date · Plotosaurus" };

export default function NewPlan() {
  return <PlannerWizard needsInviteCode={!!process.env.PLANNER_INVITE_CODE} />;
}

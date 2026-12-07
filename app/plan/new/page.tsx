import PlannerWizard, { type AgainStart } from "@/components/PlannerWizard";
import { findByToken } from "@/lib/store";

export const metadata = { title: "Plan a date · Plotosaurus" };

export default async function NewPlan({ searchParams }: { searchParams: Promise<{ demo?: string; again?: string }> }) {
  const { demo, again } = await searchParams;
  let start: AgainStart | undefined;
  // "Plan this again" from My dates: reuse the last answers and places, with a new day.
  if (again && /^[A-Za-z0-9_-]{16,64}$/.test(again)) {
    const rec = await findByToken(again, "planner").catch(() => null);
    const plan = rec?.chosen ? rec.rounds[rec.chosen.round]?.plans[rec.chosen.index] : undefined;
    if (rec && plan) {
      const places = plan.stops.filter((s) => s.kind !== "travel" && s.kind !== "home").map((s) => s.name);
      const note = `Same places as last time, in this order: ${places.join(", ")}. Check they're open on the new day; if one isn't, swap in something similar nearby.`;
      start = {
        title: plan.title,
        setup: { ...rec.setup, message: "" },
        answers: { ...rec.planner, availability: [], notes: [note, rec.planner.notes].filter(Boolean).join(" ").slice(0, 500) },
        budgetGuess: rec.plannerBudgetGuess,
      };
    }
  }
  return <PlannerWizard needsInviteCode={!!process.env.PLANNER_INVITE_CODE} startInDemo={demo === "1"} again={start} />;
}

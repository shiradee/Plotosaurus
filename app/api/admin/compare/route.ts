import { NextResponse } from "next/server";
import { makePlans } from "@/lib/generate";
import { recordSpend } from "@/lib/spend";
import type { DateRecord, PersonAnswers } from "@/lib/types";

// Runs the same test briefs through several models so plan quality and cost can be compared.
// Only for the app owner: needs the planner invite code in the x-invite-code header.
export const maxDuration = 300;

const day = (n: number) => new Date(Date.now() + n * 86400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

function answers(p: Partial<PersonAnswers>): PersonAnswers {
  return {
    scales: { energy: 3, risk: 3, noise: 3, venue: 3, flavor: 3 }, outfit: "as_you_are", playLevel: 2, alcohol: "any", cannabis: "no",
    avoid: [], access: [], food: [], notes: "", availability: [{ date: day(3), time: "evening" }, { date: day(4), time: "daytime" }], ...p,
  };
}

function brief(id: string, setup: Partial<DateRecord["setup"]>, planner: Partial<PersonAnswers>): DateRecord {
  return {
    id, createdAt: new Date().toISOString(), mode: "romance", plannerToken: "test", partnerToken: "test",
    setup: {
      plannerName: "Sam", partnerName: "Alex", familiarity: "getting_to_know", wantsInput: false, payer: "me", setting: "out",
      zip: "92103", distance: 25, regions: [], sitter: false, sitterNote: "", overBudget: false, showPriceToPartner: false, message: "", deadlineHours: 24, ...setup,
    },
    planner: answers(planner), partner: { status: "not_invited" }, rounds: [],
  };
}

const BRIEFS: Record<string, DateRecord> = {
  adventurous: brief("adventurous", { familiarity: "just_met", regions: ["coastal"] }, {
    budget: 150, scales: { energy: 5, risk: 4, noise: 4, venue: 2, flavor: 4 }, outfit: "dress_down", playLevel: 3, alcohol: "yes",
    notes: "Second date. They love the ocean and trying new food.",
  }),
  quiet: brief("quiet", { familiarity: "know_well", setting: "either", zip: "92024" }, {
    budget: 400, scales: { energy: 1, risk: 1, noise: 1, venue: 4, flavor: 2 }, outfit: "dress_up", playLevel: 1, alcohol: "no",
    access: ["Step-free or wheelchair access", "Accessible parking"], food: ["Vegetarian"], notes: "Our 10th anniversary. My partner uses a wheelchair.",
  }),
};

export async function POST(req: Request) {
  const required = process.env.PLANNER_INVITE_CODE?.trim().toLowerCase();
  if (!required || req.headers.get("x-invite-code")?.trim().toLowerCase() !== required) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  const { model, brief: briefId } = (await req.json().catch(() => ({}))) as { model?: string; brief?: string };
  const rec = BRIEFS[briefId ?? ""];
  if (!model || !rec) return NextResponse.json({ error: `Pick a model and one of: ${Object.keys(BRIEFS).join(", ")}` }, { status: 400 });
  try {
    const round = await makePlans(rec, [], "", { model });
    if (round.usage) await recordSpend(round.usage.costUsd).catch(() => {});
    return NextResponse.json(round);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}

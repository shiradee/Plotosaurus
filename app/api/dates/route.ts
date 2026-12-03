import { NextResponse } from "next/server";
import { CreateSchema } from "@/lib/schemas";
import { newToken, saveDate } from "@/lib/store";
import type { DateRecord } from "@/lib/types";

export async function POST(req: Request) {
  const parsed = CreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Some answers are missing or invalid." }, { status: 400 });
  const { inviteCode, setup, planner, plannerBudgetGuess } = parsed.data;

  const required = process.env.PLANNER_INVITE_CODE;
  if (required && inviteCode?.trim().toLowerCase() !== required.toLowerCase()) {
    return NextResponse.json({ error: "That invite code doesn't match." }, { status: 403 });
  }

  const now = new Date();
  const rec: DateRecord = {
    id: newToken(9),
    createdAt: now.toISOString(),
    mode: "romance",
    plannerToken: newToken(),
    partnerToken: newToken(),
    setup,
    planner,
    plannerBudgetGuess,
    deadline: setup.wantsInput ? new Date(now.getTime() + setup.deadlineHours * 3600_000).toISOString() : undefined,
    partner: { status: setup.wantsInput ? "waiting" : "not_invited" },
    rounds: [],
  };
  await saveDate(rec);
  return NextResponse.json({ plannerToken: rec.plannerToken });
}

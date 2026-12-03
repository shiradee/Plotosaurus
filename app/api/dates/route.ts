import { NextResponse } from "next/server";
import { CreateSchema } from "@/lib/schemas";
import { newToken, saveDate } from "@/lib/store";
import type { DateRecord } from "@/lib/types";
import { addUserDate, currentEmail, origin } from "@/lib/auth";
import { sendEmail, simpleEmail } from "@/lib/email";
import { bumpStat } from "@/lib/spend";

export async function POST(req: Request) {
  const parsed = CreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Some answers are missing or invalid." }, { status: 400 });
  const { inviteCode, demo, setup, planner, plannerBudgetGuess } = parsed.data;

  const required = process.env.PLANNER_INVITE_CODE?.trim();
  if (!demo && required && inviteCode?.trim().toLowerCase() !== required.toLowerCase()) {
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
    ...(demo ? { demo: true } : {}),
  };
  const email = await currentEmail();
  if (email) rec.ownerEmail = email;
  await saveDate(rec);
  await bumpStat(demo ? "demoDates" : "realDates").catch(() => {});
  if (email) {
    await addUserDate(email, rec);
    // A copy of the link, so the planner can get back from their inbox.
    const { text, html } = simpleEmail({
      heading: `Your date with ${setup.partnerName}`,
      body: setup.wantsInput
        ? `We'll email you when ${setup.partnerName} responds. You can also check on it anytime.`
        : "Your plans are being made now.",
      button: "Open your date",
      url: `${await origin()}/p/${rec.plannerToken}`,
      footer: "You can also find this date under My dates.",
    });
    await sendEmail({ to: email, subject: `Your date with ${setup.partnerName}`, text, html }).catch(() => false);
  }
  return NextResponse.json({ plannerToken: rec.plannerToken });
}

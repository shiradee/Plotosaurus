import { NextResponse } from "next/server";
import { PartnerSchema } from "@/lib/schemas";
import { findByToken, saveDate } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";
import { origin } from "@/lib/auth";
import { sendEmail, simpleEmail } from "@/lib/email";

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "partner");
  if (!rec) return NextResponse.json({ error: "This link isn't valid." }, { status: 404 });
  const status = effectiveStatus(rec);
  if (status === "expired") return NextResponse.json({ error: "The response deadline has passed." }, { status: 410 });
  if (status !== "waiting") return NextResponse.json({ error: "You've already responded." }, { status: 409 });

  const parsed = PartnerSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Some answers are missing or invalid." }, { status: 400 });

  const now = new Date().toISOString();
  if (parsed.data.choice === "answer") {
    const answers = parsed.data.answers;
    // Only the paying partner sets a budget.
    if (rec.setup.payer !== "them" && rec.setup.payer !== "both") delete answers.budget;
    rec.partner = { status: "answered", answers, respondedAt: now };
  } else {
    rec.partner = { status: "trusts", hardLimits: parsed.data.hardLimits, respondedAt: now };
  }
  await saveDate(rec);
  if (rec.ownerEmail) {
    const them = rec.setup.partnerName;
    const { text, html } = simpleEmail({
      heading: rec.partner.status === "answered" ? `${them} answered` : `${them} trusts you to plan it`,
      body: rec.partner.status === "answered"
        ? `${them} added their preferences. Open your date to see plans that fit both of you.`
        : `${them} chose no input, so plans use your preferences. Open your date to see them.`,
      button: "See your plans",
      url: `${await origin()}/p/${rec.plannerToken}`,
    });
    await sendEmail({ to: rec.ownerEmail, subject: rec.partner.status === "answered" ? `${them} answered` : `${them} trusts you to plan it`, text, html }).catch(() => false);
  }
  return NextResponse.json({ ok: true });
}

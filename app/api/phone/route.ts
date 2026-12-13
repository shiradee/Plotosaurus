// Link or unlink the signed-in planner's phone number (for recognizing calls to Plottie).
import { NextResponse } from "next/server";
import { z } from "zod";
import { currentEmail } from "@/lib/auth";
import { linkPhone, normPhone, phoneForEmail, showPhone, unlinkPhone } from "@/lib/phone";

const Body = z.object({ phone: z.string().max(40) });

/** The signed-in planner's linked phone, to prefill "Phone for the reservation". */
export async function GET() {
  const email = await currentEmail();
  const phone = email ? await phoneForEmail(email) : null;
  return NextResponse.json({ phone: phone ? showPhone(phone) : "" });
}

export async function POST(req: Request) {
  const email = await currentEmail();
  if (!email) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const phone = parsed.success ? normPhone(parsed.data.phone) : null;
  if (!phone) return NextResponse.json({ error: "Enter a 10-digit US phone number." }, { status: 400 });
  await linkPhone(email, phone);
  return NextResponse.json({ ok: true, phone: showPhone(phone) });
}

export async function DELETE() {
  const email = await currentEmail();
  if (!email) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  await unlinkPhone(email);
  return NextResponse.json({ ok: true });
}

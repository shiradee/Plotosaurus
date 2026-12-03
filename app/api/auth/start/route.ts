import { NextResponse } from "next/server";
import { z } from "zod";
import { origin, startLogin } from "@/lib/auth";
import { emailReady, sendEmail, simpleEmail } from "@/lib/email";

const Body = z.object({
  email: z.string().trim().email().max(200),
  claim: z.array(z.string().regex(/^[A-Za-z0-9_-]{16,64}$/)).max(50).default([]),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const isProd = process.env.NODE_ENV === "production";
  if (isProd && !emailReady()) return NextResponse.json({ error: "Email sign-in isn't set up yet. Please try again later." }, { status: 503 });

  const t = await startLogin(parsed.data.email, parsed.data.claim);
  const url = `${await origin()}/signin/verify?t=${t}`;
  const saving = parsed.data.claim.length > 0;
  const { text, html } = simpleEmail({
    heading: saving ? "Save your date to Plotosaurus" : "Sign in to Plotosaurus",
    body: saving
      ? "Use this button to sign in and save your date. After that, you'll find it under My dates on any device."
      : "Use this button to sign in. You'll see all the dates you've planned under My dates.",
    button: "Sign in",
    url,
    footer: "This link works once and expires in 15 minutes. If you didn't ask for it, you can ignore this email.",
  });
  const sent = await sendEmail({ to: parsed.data.email, subject: saving ? "Save your date" : "Your sign-in link", text, html });
  if (isProd && !sent) return NextResponse.json({ error: "We couldn't send the email. Please try again." }, { status: 502 });
  // Local development without an email service: hand the link back so it can be tested.
  return NextResponse.json({ ok: true, devLink: !isProd && !sent ? url : undefined });
}

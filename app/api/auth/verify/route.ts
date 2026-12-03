import { NextResponse } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE, SESSION_DAYS, finishLogin } from "@/lib/auth";

const Body = z.object({
  t: z.string().max(100),
  claim: z.array(z.string().regex(/^[A-Za-z0-9_-]{16,64}$/)).max(50).default([]),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "This sign-in link isn't valid." }, { status: 400 });
  const sid = await finishLogin(parsed.data.t, parsed.data.claim);
  if (!sid) return NextResponse.json({ error: "This sign-in link has expired or was already used. Request a new one." }, { status: 410 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, sid, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  return res;
}

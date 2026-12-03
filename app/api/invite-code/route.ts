import { NextResponse } from "next/server";

// Checks the planner invite code on the first step, so a wrong code is caught before the questions.
export async function POST(req: Request) {
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };
  const required = process.env.PLANNER_INVITE_CODE?.trim();
  if (required && code?.trim().toLowerCase() !== required.toLowerCase()) {
    return NextResponse.json({ error: "That invite code doesn't match." }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, endSession } from "@/lib/auth";

export async function POST() {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  await endSession(sid);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

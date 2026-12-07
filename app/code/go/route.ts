// Opens a plan from its 6-digit code. Limits guesses per person per day.
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { planForCode } from "@/lib/plancode";
import { kvGet, kvPut } from "@/lib/kv";
import { clientIp } from "@/lib/spend";

const MAX_TRIES = 20;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("c") ?? "";
  const day = new Date().toISOString().slice(0, 10);
  const key = `codetries-${day}-${createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 16)}`;
  const tries = (await kvGet<{ n: number }>(key))?.n ?? 0;
  if (tries >= MAX_TRIES) return NextResponse.redirect(new URL("/code?error=limit", url), 303);
  const planId = await planForCode(code);
  if (!planId) {
    await kvPut(key, { n: tries + 1 });
    return NextResponse.redirect(new URL("/code?error=notfound", url), 303);
  }
  return NextResponse.redirect(new URL(`/p/${planId}`, url), 303);
}

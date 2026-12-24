// Status lines for the dates remembered in this browser, so My dates can show them without signing in.
// Takes planner tokens in the body: each one already opens its date.
import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken } from "@/lib/store";
import { statusText } from "@/lib/status";

const Body = z.object({ tokens: z.array(z.string().max(64)).max(30) }); // lib/device.ts keeps 30

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Couldn't check these dates." }, { status: 400 });
  const found = await Promise.all(parsed.data.tokens.map(async (t) => {
    const rec = await findByToken(t, "planner").catch(() => null);
    return rec ? [[t, statusText(rec)]] : [];
  }));
  return NextResponse.json({ status: Object.fromEntries(found.flat()) });
}

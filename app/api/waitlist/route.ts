import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { kvGet, kvPut } from "@/lib/kv";
import { appendSheetRow, pacificNow } from "@/lib/sheet";
import { bumpStat } from "@/lib/spend";

const Body = z.object({ email: z.string().trim().toLowerCase().email().max(200), city: z.string().trim().max(80).optional(), research: z.boolean().optional() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const { email, city, research = false } = parsed.data;
  const key = `waitlist-${createHash("sha256").update(email).digest("hex").slice(0, 24)}`;
  const existing = await kvGet<{ email: string; city?: string; joinedAt: string; research?: boolean }>(key);
  if (existing) {
    // Already on the list: only record a new opt-in to user research.
    if (research && !existing.research) {
      await kvPut(key, { ...existing, research: true });
      await appendSheetRow([pacificNow(), "interest", "", "", "", "", "", "", "", "", "", "", "Opted in to user research", email]);
    }
    return NextResponse.json({ ok: true });
  }
  await kvPut(key, { email, city, research, joinedAt: new Date().toISOString() });
  await bumpStat("waitlist").catch(() => {});
  // Same sheet as feedback, with "waitlist" as the role, so signups show up next to responses.
  await appendSheetRow([pacificNow(), "interest", "", "", "", "", "", "", "", "", "", "", ["Interest list", city ? `City: ${city}` : "", research ? "Open to user research" : ""].filter(Boolean).join(". "), email]);
  return NextResponse.json({ ok: true });
}

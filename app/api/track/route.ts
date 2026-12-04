import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { kvGet, kvPut } from "@/lib/kv";

// Free, privacy-light visit counter: page views and unique visitors per day, per page, with LinkedIn referrals.
const PAGES = ["home", "demo", "plan", "waitlist"] as const;
type Page = (typeof PAGES)[number];

const day = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).replaceAll("-", "");

export async function POST(req: Request) {
  const { page, ref } = (await req.json().catch(() => ({}))) as { page?: string; ref?: string };
  if (!PAGES.includes(page as Page)) return NextResponse.json({ ok: true });
  const d = day();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "x";
  const ua = req.headers.get("user-agent") ?? "";
  if (/bot|crawler|spider|linkedinbot|preview|facebookexternalhit/i.test(ua)) return NextResponse.json({ ok: true });
  // A daily hash of IP + browser, never stored raw. Resets every day.
  const visitor = createHash("sha256").update(`${d}|${ip}|${ua}`).digest("hex").slice(0, 20);
  const seenKey = `seen-${d}${page}${visitor}`;
  const isNew = !(await kvGet(seenKey));
  if (isNew) await kvPut(seenKey, 1);
  const key = `visits-${d}`;
  const cur = (await kvGet<Record<string, number>>(key)) ?? {};
  const fromLinkedIn = /linkedin|lnkd\.in/i.test(ref ?? "");
  await kvPut(key, {
    ...cur,
    [`${page}Views`]: (cur[`${page}Views`] ?? 0) + 1,
    [`${page}People`]: (cur[`${page}People`] ?? 0) + (isNew ? 1 : 0),
    ...(fromLinkedIn ? { linkedin: (cur.linkedin ?? 0) + 1 } : {}),
  });
  return NextResponse.json({ ok: true });
}

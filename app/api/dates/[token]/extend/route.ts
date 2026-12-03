import { NextResponse } from "next/server";
import { findByToken, saveDate } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";

export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  const status = effectiveStatus(rec);
  if (status !== "waiting" && status !== "expired") return NextResponse.json({ error: "There's no open link to extend." }, { status: 400 });
  const base = Math.max(Date.now(), Date.parse(rec.deadline ?? new Date().toISOString()));
  rec.deadline = new Date(base + 24 * 3600_000).toISOString();
  rec.partner.status = "waiting";
  await saveDate(rec);
  return NextResponse.json({ ok: true });
}

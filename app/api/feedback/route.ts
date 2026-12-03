import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { kvPut } from "@/lib/kv";
import { newToken } from "@/lib/store";

const Rating = z.number().int().min(1).max(5).optional();
const FeedbackSchema = z.object({
  role: z.enum(["planner", "partner", "visitor"]).default("visitor"),
  ref: z.string().max(80).optional(),
  went: z.enum(["yes", "not_yet", "no"]).optional(),
  planningEase: Rating,
  bookingEase: Rating,
  helped: Rating,
  useAgain: z.enum(["yes", "maybe", "no"]).optional(),
  recommend: z.number().int().min(0).max(10).optional(),
  wouldPay: z.enum(["yes", "maybe", "no"]).optional(),
  bugs: z.string().max(4000).optional(),
  ideas: z.string().max(4000).optional(),
  other: z.string().max(4000).optional(),
  email: z.string().max(200).optional(),
});

const LABELS: Record<string, string> = { yes: "Yes", not_yet: "Not yet", no: "No", maybe: "Maybe" };

export async function POST(req: Request) {
  const parsed = FeedbackSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your answers and try again." }, { status: 400 });
  const f = parsed.data;
  const answered = Object.entries(f).some(([k, v]) => !["role", "ref"].includes(k) && v !== undefined && v !== "");
  if (!answered) return NextResponse.json({ error: "Answer at least one question." }, { status: 400 });

  // Never store the private date link itself, only a short fingerprint of it.
  const dateId = f.ref ? createHash("sha256").update(f.ref).digest("hex").slice(0, 8) : "";
  const submitted = new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles" });
  const row = [
    submitted, f.role, dateId, LABELS[f.went ?? ""] ?? "", f.planningEase ?? "", f.bookingEase ?? "", f.helped ?? "",
    LABELS[f.useAgain ?? ""] ?? "", f.recommend ?? "", LABELS[f.wouldPay ?? ""] ?? "",
    f.bugs?.trim() ?? "", f.ideas?.trim() ?? "", f.other?.trim() ?? "", f.email?.trim() ?? "",
  ];

  // Keep a copy in the app's own storage in case the sheet is unreachable.
  await kvPut(`feedback-${newToken(9)}`, { ...f, ref: undefined, dateId, submittedAt: new Date().toISOString() }).catch((e) => console.error("feedback store", e));

  const url = process.env.FEEDBACK_SHEET_URL?.trim();
  if (url) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row }),
      redirect: "follow",
    }).catch((e) => { console.error("feedback sheet", e); return null; });
    if (!res || !res.ok) console.error("feedback sheet status", res?.status);
  } else {
    console.log("[feedback, no FEEDBACK_SHEET_URL]", JSON.stringify(row));
  }
  return NextResponse.json({ ok: true });
}

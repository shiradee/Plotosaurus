// Custom function for Plottie: "get_date_options". Returns the 3 plans once they're ready.
import { NextResponse } from "next/server";
import { verifyRetell } from "@/lib/retell";
import { findByToken } from "@/lib/store";
import { spoken } from "@/lib/voice";
import { origin } from "@/lib/auth";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRetell(raw, req.headers.get("x-retell-signature"))) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  let planId = "";
  try { const b = JSON.parse(raw); planId = String(b?.args?.plan_id ?? b?.plan_id ?? ""); } catch {}
  const rec = planId ? await findByToken(planId, "planner") : null;
  if (!rec) return NextResponse.json({ result: "No plan found with that plan_id." });
  if (rec.voice?.status === "failed") {
    return NextResponse.json({ status: "failed", result: "Making plans failed. Apologize, and offer to text the caller a link to try again on the web." });
  }
  const round = rec.rounds.at(-1);
  if (!round) return NextResponse.json({ status: "not_ready", result: "Not ready yet. Keep chatting for about 10 more seconds, then call get_date_options again." });
  return NextResponse.json({
    status: "ready",
    result: "Present option 1 only, in 3 or 4 sentences: the time span, each stop by name with travel time between stops, and the total. For meals, say the estimate assumes a shared appetizer and an entree and a drink each. Offer the next option only when the caller asks.",
    link: `${await origin()}/p/${rec.plannerToken}`,
    options: round.plans.map((p, i) => spoken(p, i + 1)),
  });
}

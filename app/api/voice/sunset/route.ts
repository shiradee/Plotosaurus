// Custom function for the Plottie voice agent: "When is sunset on this date?"
// Retell calls this during a call (POST). Args: { date: "YYYY-MM-DD" }.
import { NextResponse } from "next/server";
import { verifyRetell } from "@/lib/retell";
import { sunTimes } from "@/lib/sun";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRetell(raw, req.headers.get("x-retell-signature"))) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }
  let date = "";
  try {
    const body = JSON.parse(raw);
    date = String(body?.args?.date ?? body?.date ?? "");
  } catch {}
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ result: "I need the date as year-month-day, like 2026-12-12." });
  }
  const { sunrise, sunset } = sunTimes(date);
  // `result` is what Plottie reads; the other fields can fill Retell response variables.
  return NextResponse.json({ result: `On ${date} in San Diego, sunrise is at ${sunrise} and sunset is at ${sunset}.`, sunrise, sunset });
}

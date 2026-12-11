// Custom function for the "Plottie booker" agent: report_booking_result.
// Retell calls this during a booking call (POST) with { call, args }.
import { NextResponse } from "next/server";
import { verifyRetell } from "@/lib/retell";
import { reportResult } from "@/lib/booking";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRetell(raw, req.headers.get("x-retell-signature"))) return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  let body: { call?: Parameters<typeof reportResult>[0]; args?: Record<string, unknown> } = {};
  try { body = JSON.parse(raw); } catch {}
  const result = await reportResult(body.call, body.args ?? {});
  return NextResponse.json({ result });
}

// Scheduled run (Vercel Schedules, every 15 minutes in quiet hours): places waiting booking calls,
// closes out calls that never reported an ending, and sends any missing result emails.
import { NextResponse } from "next/server";
import { runQueue } from "@/lib/booking";

async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return NextResponse.json(await runQueue());
}
export const GET = handle;
export const POST = handle;

// The planner confirms a booking call: Plottie calls the venue now (quiet hours) or later.
import { NextResponse } from "next/server";
import { z } from "zod";
import { findByToken } from "@/lib/store";
import { currentEmail } from "@/lib/auth";
import { bookingAllowedFor, bookingConfigured, createBooking } from "@/lib/booking";
import { toE164 } from "@/lib/booking-shared";

const Body = z.object({
  stop: z.number().int().min(0).max(5),
  phone: z.string().max(40),
  partySize: z.number().int().min(1).max(12),
  time: z.string().regex(/^\d{1,2}:\d{2}\s?[AaPp][Mm]$/),
  flexMinutes: z.union([z.literal(0), z.literal(30), z.literal(60)]),
  name: z.string().trim().min(1).max(60),
  notes: z.string().max(300).default(""),
  occasion: z.string().max(30).default("Date night"),
  seating: z.array(z.string().max(30)).max(4).default([]),
  wishRequired: z.boolean().default(false),
  contactPhone: z.string().max(40).default(""),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  if (!rec) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  if (!rec.demo) {
    const email = await currentEmail();
    if (!email || email !== rec.ownerEmail || !bookingAllowedFor(email)) return NextResponse.json({ error: "Booking calls aren't turned on for your account." }, { status: 403 });
    if (!bookingConfigured()) return NextResponse.json({ error: "Booking calls aren't set up yet." }, { status: 503 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check the details and try again." }, { status: 400 });
  const phone = toE164(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Enter a US phone number with area code, like (619) 555-0123." }, { status: 400 });
  const contactPhone = parsed.data.contactPhone.trim() ? toE164(parsed.data.contactPhone) : null;
  if (parsed.data.contactPhone.trim() && !contactPhone) return NextResponse.json({ error: "Enter your phone number with area code, or leave it empty." }, { status: 400 });
  const out = await createBooking(rec, { ...parsed.data, phone, contactPhone });
  if (typeof out === "string") return NextResponse.json({ error: out }, { status: 400 });
  return NextResponse.json({ ok: true, status: out.status });
}

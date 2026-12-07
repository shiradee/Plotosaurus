// "Add Plottie to contacts": a contact card with her photo, phone number and website.
import { PLOTTIE_PHOTO_JPEG_BASE64 } from "@/lib/plottie-photo";

// vCard lines over 75 characters are folded with a leading space.
const fold = (line: string) => line.match(/.{1,74}/g)!.join("\r\n ");

export function GET() {
  const phone = (process.env.PLOTTIE_PHONE ?? "").replace(/[^\d+]/g, "");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:;Plottie;;;",
    "FN:Plottie",
    "ORG:Plotosaurus",
    "TITLE:AI date planner",
    phone && `TEL;TYPE=CELL,VOICE:${phone}`,
    "URL:https://plotosaur.us",
    "NOTE:Call to plan a date. Plottie is an AI. Calls are recorded.",
    fold(`PHOTO;ENCODING=b;TYPE=JPEG:${PLOTTIE_PHOTO_JPEG_BASE64}`),
    "END:VCARD",
  ].filter(Boolean);
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": 'attachment; filename="Plottie.vcf"', "Cache-Control": "public, max-age=3600" },
  });
}

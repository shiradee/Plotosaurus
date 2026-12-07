// Checks that a request really came from Retell (our voice platform).
// Retell signs each request: header "v={timestamp ms},d={hex HMAC-SHA256 of rawBody + timestamp, keyed with the API key}".
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyRetell(rawBody: string, header: string | null): boolean {
  const key = process.env.RETELL_API_KEY?.trim();
  if (!key || !header) return false;
  const m = /^v=(\d+),d=([0-9a-f]+)$/i.exec(header.trim());
  if (!m) return false;
  const [, ts, digest] = m;
  if (Math.abs(Date.now() - Number(ts)) > 5 * 60 * 1000) return false; // older than 5 minutes: possible replay
  const expected = createHmac("sha256", key).update(rawBody + ts).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(digest, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

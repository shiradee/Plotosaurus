// Links a planner's phone number to their account, so Plottie can recognize callers by caller ID
// and email them their plans. No texting: Plotosaurus never sends anything to the phone.
import "server-only";
import { createHash } from "node:crypto";
import { kvDelete, kvGet, kvPut } from "./kv";

const hash = (s: string) => createHash("sha256").update(s).digest("base64url");

/** US numbers only, returned as +1XXXXXXXXXX. Null when it isn't a 10-digit US number. */
export function normPhone(input: string): string | null {
  let d = (input ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? `+1${d}` : null;
}

/** "(619) 555-0123" for display. */
export const showPhone = (p: string) => p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");

/** "•••-0123", so the caller hears which number without it being read out in full. */
export const lastFour = (p: string) => p.slice(-4);

interface Link { email: string }
interface Mine { phone: string }

export async function phoneForEmail(email: string): Promise<string | null> {
  return (await kvGet<Mine>(`userphone-${hash(email)}`))?.phone ?? null;
}

export async function emailForPhone(phone: string | undefined | null): Promise<string | null> {
  const p = phone ? normPhone(phone) : null;
  if (!p) return null;
  return (await kvGet<Link>(`phone-${hash(p)}`))?.email ?? null;
}

/** Links a number to an account. Moves it if another account had it; replaces this account's old number. */
export async function linkPhone(email: string, phone: string) {
  const old = await phoneForEmail(email);
  if (old && old !== phone) await kvDelete(`phone-${hash(old)}`).catch(() => {});
  const prevOwner = await emailForPhone(phone);
  if (prevOwner && prevOwner !== email) await kvDelete(`userphone-${hash(prevOwner)}`).catch(() => {});
  await kvPut(`phone-${hash(phone)}`, { email } satisfies Link);
  await kvPut(`userphone-${hash(email)}`, { phone } satisfies Mine);
}

export async function unlinkPhone(email: string) {
  const old = await phoneForEmail(email);
  if (old) await kvDelete(`phone-${hash(old)}`).catch(() => {});
  await kvDelete(`userphone-${hash(email)}`).catch(() => {});
}

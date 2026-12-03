// Passwordless sign-in for planners. Partners never need an account.
// A sign-in link holds a one-time token (15 minutes). Signing in sets a session cookie (90 days).
import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { kvDelete, kvGet, kvPut } from "./kv";
import { findByToken, newToken, saveDate } from "./store";
import type { DateRecord } from "./types";

export const SESSION_COOKIE = "plt_session";
export const SESSION_DAYS = 90;
const hash = (s: string) => createHash("sha256").update(s).digest("base64url");
export const normEmail = (e: string) => e.trim().toLowerCase();

interface Login { email: string; exp: number; claim: string[] }
interface Session { email: string; exp: number }
export interface UserDate { token: string; partnerName: string; createdAt: string }
interface User { email: string; dates: UserDate[] }

export async function origin() {
  // Links we share or email always use the public domain in production (the vercel.app address needs a Vercel login).
  if (process.env.VERCEL_ENV === "production") return process.env.PUBLIC_ORIGIN ?? "https://plotosaur.us";
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export async function startLogin(email: string, claim: string[]) {
  const t = newToken(24);
  await kvPut(`login-${hash(t)}`, { email: normEmail(email), exp: Date.now() + 15 * 60_000, claim } satisfies Login);
  return t;
}

/** Uses up a sign-in token and returns a new session id, or null if the link is invalid or expired. */
export async function finishLogin(t: string, extraClaim: string[]) {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(t)) return null;
  const key = `login-${hash(t)}`;
  const login = await kvGet<Login>(key);
  if (!login) return null;
  await kvDelete(key);
  if (login.exp < Date.now()) return null;
  const sid = newToken(24);
  await kvPut(`session-${hash(sid)}`, { email: login.email, exp: Date.now() + SESSION_DAYS * 86400_000 } satisfies Session);
  await claimDates(login.email, [...login.claim, ...extraClaim]);
  return sid;
}

export async function endSession(sid: string) {
  if (sid) await kvDelete(`session-${hash(sid)}`).catch(() => {});
}

export async function currentEmail(): Promise<string | null> {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sid || !/^[A-Za-z0-9_-]+$/.test(sid)) return null;
  const s = await kvGet<Session>(`session-${hash(sid)}`);
  return s && s.exp > Date.now() ? s.email : null;
}

export async function getUserDates(email: string): Promise<UserDate[]> {
  return (await kvGet<User>(`user-${hash(email)}`))?.dates ?? [];
}

export async function addUserDate(email: string, rec: DateRecord) {
  const key = `user-${hash(email)}`;
  const user = (await kvGet<User>(key)) ?? { email, dates: [] };
  if (user.dates.some((d) => d.token === rec.plannerToken)) return;
  user.dates.unshift({ token: rec.plannerToken, partnerName: rec.setup.partnerName, createdAt: rec.createdAt });
  await kvPut(key, user);
}

/** Attaches dates to an account. A date that already belongs to someone else is skipped. */
export async function claimDates(email: string, tokens: string[]) {
  for (const token of [...new Set(tokens)].slice(0, 50)) {
    const rec = await findByToken(token, "planner").catch(() => null);
    if (!rec || (rec.ownerEmail && rec.ownerEmail !== email)) continue;
    if (!rec.ownerEmail) {
      rec.ownerEmail = email;
      await saveDate(rec);
    }
    await addUserDate(email, rec);
  }
}

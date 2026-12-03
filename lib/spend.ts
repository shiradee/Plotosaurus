// Tracks Claude spend so a burst of visitors can't run up the bill.
import "server-only";
import { createHash } from "node:crypto";
import { kvGet, kvPut } from "./kv";

/** Price per million tokens, input and output (USD). */
export const PRICES: Record<string, { in: number; out: number }> = {
  "claude-opus-5-5": { in: 4, out: 20 },
  "claude-opus-5": { in: 5, out: 25 },
  "claude-opus-4-8": { in: 5, out: 25 },
  "claude-sonnet-5-5": { in: 2, out: 10 },
  "claude-sonnet-5": { in: 2, out: 10 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
};

export const planModel = () => process.env.PLAN_MODEL?.trim() || "claude-sonnet-5-5";
export const dailyLimitUsd = () => Number(process.env.DAILY_SPEND_LIMIT_USD) || 5;
export const perPersonPerDay = () => Number(process.env.PLANS_PER_PERSON_PER_DAY) || 6;

export function costUsd(model: string, inputTokens: number, outputTokens: number) {
  const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
  return (inputTokens * p.in + outputTokens * p.out) / 1_000_000;
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).replaceAll("-", "");

export async function spentToday(): Promise<number> {
  return (await kvGet<{ usd: number }>(`spend-${today()}`))?.usd ?? 0;
}

export async function recordSpend(usd: number) {
  const key = `spend-${today()}`;
  const cur = (await kvGet<{ usd: number; rounds: number }>(key)) ?? { usd: 0, rounds: 0 };
  await kvPut(key, { usd: cur.usd + usd, rounds: cur.rounds + 1 });
}

const personKey = (ip: string) => `person-${today()}${createHash("sha256").update(ip).digest("hex").slice(0, 16)}`;

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

/** Why a new round of plans can't be made right now, or null if it can. */
export async function spendBlock(ip: string): Promise<"daily" | "person" | null> {
  if ((await spentToday()) >= dailyLimitUsd()) return "daily";
  const n = (await kvGet<{ n: number }>(personKey(ip)))?.n ?? 0;
  if (n >= perPersonPerDay()) return "person";
  return null;
}

export async function countPersonRound(ip: string) {
  const k = personKey(ip);
  const n = (await kvGet<{ n: number }>(k))?.n ?? 0;
  await kvPut(k, { n: n + 1 });
}

export type StatField = "demoDates" | "realDates" | "waitlist" | "feedback";

/** Counts events per Pacific day, for the owner's usage page. */
export async function bumpStat(field: StatField) {
  const key = `stats-${today()}`;
  const cur = (await kvGet<Partial<Record<StatField, number>>>(key)) ?? {};
  await kvPut(key, { ...cur, [field]: (cur[field] ?? 0) + 1 });
}

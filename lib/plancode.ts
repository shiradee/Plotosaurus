// Short spoken codes for plans made on a call: "Go to plotosaur.us/code and enter 482 915."
import "server-only";
import { randomInt } from "node:crypto";
import { kvGet, kvPut } from "./kv";

const DAYS = 14;

export async function newPlanCode(planId: string): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = String(randomInt(100000, 1000000));
    if (await kvGet(`code-${code}`)) continue;
    await kvPut(`code-${code}`, { planId, expires: Date.now() + DAYS * 86400000 });
    return code;
  }
  throw new Error("Could not make a plan code");
}

export async function planForCode(code: string): Promise<string | null> {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return null;
  const hit = await kvGet<{ planId: string; expires: number }>(`code-${clean}`);
  return hit && hit.expires > Date.now() ? hit.planId : null;
}

/** Spoken form: "482 915". */
export const sayCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

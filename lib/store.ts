// Storage: Neon Postgres when DATABASE_URL is set, otherwise JSON files in .data/ (local dev only).
import "server-only";
import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { DateRecord } from "./types";

export const newToken = (bytes = 16) => randomBytes(bytes).toString("base64url");

const useDb = !!process.env.DATABASE_URL;

async function sql() {
  const { neon } = await import("@neondatabase/serverless");
  return neon(process.env.DATABASE_URL!);
}

let tableReady: Promise<void> | null = null;
function ensureTable() {
  tableReady ??= (async () => {
    const q = await sql();
    await q`CREATE TABLE IF NOT EXISTS dates (
      id text PRIMARY KEY,
      planner_token text UNIQUE NOT NULL,
      partner_token text UNIQUE NOT NULL,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
  })();
  return tableReady;
}

const dir = path.join(process.cwd(), ".data");

async function readAllFiles(): Promise<DateRecord[]> {
  try {
    const files = await fs.readdir(dir);
    return Promise.all(files.filter((f) => f.endsWith(".json")).map(async (f) => JSON.parse(await fs.readFile(path.join(dir, f), "utf8"))));
  } catch {
    return [];
  }
}

export async function saveDate(rec: DateRecord): Promise<void> {
  if (useDb) {
    await ensureTable();
    const q = await sql();
    await q`INSERT INTO dates (id, planner_token, partner_token, data, updated_at)
      VALUES (${rec.id}, ${rec.plannerToken}, ${rec.partnerToken}, ${JSON.stringify(rec)}::jsonb, now())
      ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
    return;
  }
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${rec.id}.json`), JSON.stringify(rec, null, 2));
}

export async function findByToken(token: string, role: "planner" | "partner"): Promise<DateRecord | null> {
  if (!token || token.length < 16) return null;
  if (useDb) {
    await ensureTable();
    const q = await sql();
    const rows =
      role === "planner"
        ? await q`SELECT data FROM dates WHERE planner_token = ${token} LIMIT 1`
        : await q`SELECT data FROM dates WHERE partner_token = ${token} LIMIT 1`;
    return (rows[0]?.data as DateRecord) ?? null;
  }
  const all = await readAllFiles();
  return all.find((r) => (role === "planner" ? r.plannerToken : r.partnerToken) === token) ?? null;
}

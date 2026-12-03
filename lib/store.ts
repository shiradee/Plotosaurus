// Storage, in order of preference:
// 1. Neon Postgres when DATABASE_URL is set.
// 2. Private Vercel Blob when BLOB_READ_WRITE_TOKEN or BLOB_STORE_ID (OIDC) is set (one JSON file per date, plus a partner-token index).
// 3. JSON files in .data/ (local dev only).
import "server-only";
import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { DateRecord } from "./types";

export const newToken = (bytes = 16) => randomBytes(bytes).toString("base64url");

const useDb = !!process.env.DATABASE_URL;
const useBlob = !useDb && !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

async function blobPut(pathname: string, body: string) {
  const { put } = await import("@vercel/blob");
  await put(pathname, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
}
async function blobGet<T>(pathname: string): Promise<T | null> {
  const { get } = await import("@vercel/blob");
  const res = await get(pathname, { access: "private", useCache: false }).catch(() => null);
  if (!res || res.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text()) as T;
}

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
  if (useBlob) {
    await blobPut(`dates/${rec.plannerToken}.json`, JSON.stringify(rec));
    await blobPut(`partners/${rec.partnerToken}.json`, JSON.stringify({ plannerToken: rec.plannerToken }));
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
  if (useBlob) {
    if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
    const plannerToken = role === "planner" ? token : (await blobGet<{ plannerToken: string }>(`partners/${token}.json`))?.plannerToken;
    return plannerToken ? blobGet<DateRecord>(`dates/${plannerToken}.json`) : null;
  }
  const all = await readAllFiles();
  return all.find((r) => (role === "planner" ? r.plannerToken : r.partnerToken) === token) ?? null;
}

/** Every stored date (owner usage page only). Reads up to 1,000. */
export async function listAllDates(): Promise<DateRecord[]> {
  if (useDb) {
    await ensureTable();
    const q = await sql();
    return (await q`SELECT data FROM dates ORDER BY updated_at DESC LIMIT 1000`).map((r) => r.data as DateRecord);
  }
  if (useBlob) {
    const { list } = await import("@vercel/blob");
    const { blobs } = await list({ prefix: "dates/", limit: 1000 });
    const recs = await Promise.all(blobs.map((b) => blobGet<DateRecord>(b.pathname).catch(() => null)));
    return recs.filter((r): r is DateRecord => !!r);
  }
  return readAllFiles();
}

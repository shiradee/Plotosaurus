// Small JSON key-value store for accounts, sign-in links and sessions.
// Uses the same backend as dates: Neon, then private Vercel Blob, then .data/kv locally.
import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

const useDb = !!process.env.DATABASE_URL;
const useBlob = !useDb && !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const safe = (key: string) => {
  if (!/^[a-z]+-[A-Za-z0-9_-]+$/.test(key)) throw new Error("Bad key");
  return key;
};

async function sql() {
  const { neon } = await import("@neondatabase/serverless");
  return neon(process.env.DATABASE_URL!);
}
let ready: Promise<void> | null = null;
function ensureTable() {
  ready ??= (async () => {
    const q = await sql();
    await q`CREATE TABLE IF NOT EXISTS kv (key text PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`;
  })();
  return ready;
}
const dir = path.join(process.cwd(), ".data", "kv");

export async function kvGet<T>(key: string): Promise<T | null> {
  safe(key);
  if (useDb) {
    await ensureTable();
    const rows = await (await sql())`SELECT data FROM kv WHERE key = ${key} LIMIT 1`;
    return (rows[0]?.data as T) ?? null;
  }
  if (useBlob) {
    const { get } = await import("@vercel/blob");
    const res = await get(`kv/${key}.json`, { access: "private", useCache: false }).catch(() => null);
    if (!res || res.statusCode !== 200) return null;
    return JSON.parse(await new Response(res.stream).text()) as T;
  }
  try {
    return JSON.parse(await fs.readFile(path.join(dir, `${key}.json`), "utf8")) as T;
  } catch {
    return null;
  }
}

export async function kvPut(key: string, value: unknown): Promise<void> {
  safe(key);
  const body = JSON.stringify(value);
  if (useDb) {
    await ensureTable();
    await (await sql())`INSERT INTO kv (key, data, updated_at) VALUES (${key}, ${body}::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
    return;
  }
  if (useBlob) {
    const { put } = await import("@vercel/blob");
    await put(`kv/${key}.json`, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
    return;
  }
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${key}.json`), body);
}

export async function kvDelete(key: string): Promise<void> {
  safe(key);
  if (useDb) {
    await ensureTable();
    await (await sql())`DELETE FROM kv WHERE key = ${key}`;
    return;
  }
  if (useBlob) {
    const { del } = await import("@vercel/blob");
    await del(`kv/${key}.json`).catch(() => {});
    return;
  }
  await fs.rm(path.join(dir, `${key}.json`), { force: true });
}

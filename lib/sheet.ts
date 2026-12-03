// Appends a row to the feedback Google Sheet through its Apps Script web app (which also emails the owner).
import "server-only";

export async function appendSheetRow(row: (string | number)[]) {
  const url = process.env.FEEDBACK_SHEET_URL?.trim();
  if (!url) { console.log("[sheet, no FEEDBACK_SHEET_URL]", JSON.stringify(row)); return; }
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ row }), redirect: "follow" })
    .catch((e) => { console.error("sheet", e); return null; });
  if (!res || !res.ok) console.error("sheet status", res?.status);
}

export const pacificNow = () => new Date().toLocaleString("en-US", { timeZone: "America/Los_Angeles" });

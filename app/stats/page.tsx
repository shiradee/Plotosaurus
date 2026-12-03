import { Wordmark } from "@/components/Brand";
import { kvGet } from "@/lib/kv";
import { dailyLimitUsd } from "@/lib/spend";

export const dynamic = "force-dynamic";
export const metadata = { title: "Usage · Plotosaurus", robots: { index: false } };

// Claude spend per day, for the app owner. Open with ?code=<invite code>.
export default async function Stats({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const required = process.env.PLANNER_INVITE_CODE?.trim().toLowerCase();
  if (!required || code?.trim().toLowerCase() !== required) {
    return <main className="shell"><header className="topbar"><Wordmark /></header><p>Add <code>?code=</code> and the invite code to the address to see usage.</p></main>;
  }
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - i * 86400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }));
  const rows = await Promise.all(days.map(async (d) => ({ d, v: await kvGet<{ usd: number; rounds: number }>(`spend-${d.replaceAll("-", "")}`) })));
  const total = rows.reduce((s, r) => s + (r.v?.usd ?? 0), 0);
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <div className="stack">
        <h1>Usage</h1>
        <p className="muted">Claude spend on plans, by day (Pacific). Daily cap: ${dailyLimitUsd()}. Counted since the cap was added on Dec 3. Demo plans cost nothing and aren&apos;t counted.</p>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={{ textAlign: "left" }}>Day</th><th style={{ textAlign: "right" }}>Rounds of plans</th><th style={{ textAlign: "right" }}>Spend</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.d} style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ padding: "6px 0" }}>{r.d}</td>
                <td style={{ textAlign: "right" }}>{r.v?.rounds ?? 0}</td>
                <td style={{ textAlign: "right" }}>${(r.v?.usd ?? 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p><b>Last 14 days: ${total.toFixed(2)}</b></p>
      </div>
    </main>
  );
}

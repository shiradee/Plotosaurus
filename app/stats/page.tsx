import { Wordmark } from "@/components/Brand";
import { kvGet } from "@/lib/kv";
import { listAllDates } from "@/lib/store";
import { dailyLimitUsd, type StatField } from "@/lib/spend";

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
  const rows = await Promise.all(days.map(async (d) => {
    const k = d.replaceAll("-", "");
    const [v, st] = await Promise.all([kvGet<{ usd: number; rounds: number }>(`spend-${k}`), kvGet<Partial<Record<StatField, number>>>(`stats-${k}`)]);
    const vis = (await kvGet<Record<string, number>>(`visits-${k}`)) ?? {};
    return { d, v, st: st ?? {}, vis };
  }));
  // Counted from the stored dates themselves, so this goes back to the first date.
  const all = await listAllDates().catch(() => []);
  const byDay = new Map<string, { demo: number; real: number; partner: number; chosen: number }>();
  for (const r of all) {
    const d = new Date(r.createdAt).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
    const v = byDay.get(d) ?? { demo: 0, real: 0, partner: 0, chosen: 0 };
    if (r.demo) v.demo++; else v.real++;
    if (r.partner.status === "answered" || r.partner.status === "trusts") v.partner++;
    if (r.chosen) v.chosen++;
    byDay.set(d, v);
  }
  const dayRows = [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const total = rows.reduce((s, r) => s + (r.v?.usd ?? 0), 0);
  return (
    <main className="shell" style={{ maxWidth: 900 }}>
      <header className="topbar"><Wordmark /></header>
      <div className="stack" style={{ overflowX: "auto" }}>
        <h1>Usage</h1>
        <p className="muted">Claude spend on plans, by day (Pacific). Daily cap: ${dailyLimitUsd()}. Counted since the cap was added on Dec 3. Date and signup counts start Dec 3 evening; earlier visits aren&apos;t counted. Visitor counts start Dec 3 at 4 PM; each person is counted once per page per day.</p>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={{ textAlign: "left" }}>Day</th><th style={{ textAlign: "right" }}>Demo visitors</th><th style={{ textAlign: "right" }}>Homepage visitors</th><th style={{ textAlign: "right" }}>From LinkedIn</th><th style={{ textAlign: "right" }}>Demo dates</th><th style={{ textAlign: "right" }}>Real dates</th><th style={{ textAlign: "right" }}>Plan rounds</th><th style={{ textAlign: "right" }}>Interest list</th><th style={{ textAlign: "right" }}>Feedback</th><th style={{ textAlign: "right" }}>Spend</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.d} style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ padding: "6px 0" }}>{r.d}</td>
                <td style={{ textAlign: "right" }}>{r.vis.demoPeople ?? 0}</td>
                <td style={{ textAlign: "right" }}>{r.vis.homePeople ?? 0}</td>
                <td style={{ textAlign: "right" }}>{r.vis.linkedin ?? 0}</td>
                <td style={{ textAlign: "right" }}>{r.st.demoDates ?? 0}</td>
                <td style={{ textAlign: "right" }}>{r.st.realDates ?? 0}</td>
                <td style={{ textAlign: "right" }}>{r.v?.rounds ?? 0}</td>
                <td style={{ textAlign: "right" }}>{r.st.waitlist ?? 0}</td>
                <td style={{ textAlign: "right" }}>{r.st.feedback ?? 0}</td>
                <td style={{ textAlign: "right" }}>${(r.v?.usd ?? 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p><b>Last 14 days: ${total.toFixed(2)}</b></p>
        <h2>All dates, by the day they were started</h2>
        <p className="muted small">Counted from every saved date, so this includes the days before tracking began.</p>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={{ textAlign: "left" }}>Day</th><th style={{ textAlign: "right" }}>Demo dates</th><th style={{ textAlign: "right" }}>Real dates</th><th style={{ textAlign: "right" }}>Partner responded</th><th style={{ textAlign: "right" }}>Plan chosen</th></tr></thead>
          <tbody>
            {dayRows.map(([d, v]) => (
              <tr key={d} style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ padding: "6px 0" }}>{d}</td>
                <td style={{ textAlign: "right" }}>{v.demo}</td>
                <td style={{ textAlign: "right" }}>{v.real}</td>
                <td style={{ textAlign: "right" }}>{v.partner}</td>
                <td style={{ textAlign: "right" }}>{v.chosen}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

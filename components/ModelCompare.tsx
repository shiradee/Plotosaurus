"use client";
import { useState } from "react";
import type { Round } from "@/lib/types";

const MODELS = [
  { id: "claude-opus-5-5", label: "Opus 5.5" },
  { id: "claude-sonnet-5-5", label: "Sonnet 5.5 (current)" },
  { id: "claude-haiku-5-5", label: "Haiku 5.5" },
];
const BRIEFS = [
  { id: "adventurous", label: "Second date, adventurous, $150, coastal, drinks OK" },
  { id: "quiet", label: "10th anniversary, quiet and fancy, $400, wheelchair access, vegetarian, no alcohol" },
];

type Result = Round | { error: string } | "running";

export default function ModelCompare() {
  const [code, setCode] = useState("");
  const [results, setResults] = useState<Record<string, Result>>({});
  const [started, setStarted] = useState(false);

  async function run() {
    setStarted(true);
    const jobs = BRIEFS.flatMap((b) => MODELS.map((m) => ({ key: `${b.id}|${m.id}`, brief: b.id, model: m.id })));
    setResults(Object.fromEntries(jobs.map((j) => [j.key, "running" as const])));
    await Promise.all(jobs.map(async (j) => {
      const res = await fetch("/api/admin/compare", { method: "POST", headers: { "Content-Type": "application/json", "x-invite-code": code }, body: JSON.stringify({ brief: j.brief, model: j.model }) }).catch(() => null);
      const data = res ? await res.json().catch(() => ({ error: "Bad response" })) : { error: "Network error" };
      setResults((r) => ({ ...r, [j.key]: res?.ok ? data : { error: data.error ?? "Failed" } }));
    }));
  }

  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="stack-sm">
        <h1>Compare models</h1>
        <p className="muted">Runs two test dates through three Claude models and shows the plans side by side, with cost and time. One run costs about $1 and takes 1 to 2 minutes.</p>
      </div>
      {!started && (
        <div className="stack-sm" style={{ maxWidth: 420 }}>
          <label className="field">Invite code
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="none" autoComplete="off" />
          </label>
          <button className="btn" disabled={!code.trim()} onClick={run}>Run comparison</button>
        </div>
      )}
      {started && BRIEFS.map((b) => (
        <section key={b.id} className="stack-sm">
          <h2>{b.label}</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
            {MODELS.map((m) => {
              const r = results[`${b.id}|${m.id}`];
              return (
                <div key={m.id} className="card stack-sm">
                  <h3>{m.label}</h3>
                  {r === "running" || !r ? <p className="muted">Making plans…</p>
                    : "error" in r ? <p className="error">{r.error}</p>
                    : (
                      <>
                        {r.usage && <p className="small muted">${r.usage.costUsd.toFixed(3)} per round · {r.usage.seconds} seconds{r.usage.model !== m.id ? ` · answered by ${r.usage.model}` : ""}</p>}
                        {r.plans.map((p, i) => (
                          <div key={i} className="stack-sm" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                            <b>{p.title}</b>
                            <span className="small">{p.totalEstimate}{p.isOverBudget ? " (over budget)" : ""}</span>
                            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                              {p.stops.map((s, k) => <li key={k}>{s.time} {s.name}, {s.area}. {s.description}{s.playPrompt ? ` Play: ${s.playPrompt}` : ""}</li>)}
                            </ul>
                          </div>
                        ))}
                      </>
                    )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

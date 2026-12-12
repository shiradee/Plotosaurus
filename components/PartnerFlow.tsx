"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Familiarity, Outfit, PartnerStatus, Payer, PersonAnswers, Plan } from "@/lib/types";
import { OUTFITS, formatDay } from "@/lib/options";
import { googleCalendarLink } from "@/lib/links";
import { PlottieHero, Wordmark } from "./Brand";
import { BUDGET_PRESETS, Availability, MoneyInput, PreferencesFields, Progress, RestrictionsFields, emptyAnswers } from "./Fields";
import { PlanCard } from "./PlanCard";

export interface PartnerView {
  token: string;
  plannerName: string;
  partnerName: string;
  message: string;
  deadline: string | null;
  status: PartnerStatus;
  asksBudget: boolean;
  payer: Payer;
  familiarity: Familiarity;
  chosen:
    | { reveal: "full"; plan: Plan; outside?: boolean }
    | { reveal: "hints"; date: string; startTime: string; endTime: string; outfit: Outfit; setting: "home" | "out"; cost: string; outside?: boolean }
    | null;
  icsUrl: string;
}

type Screen = "invite" | "trust" | "prefs" | "restrictions" | "availability" | "budget";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function PartnerFlow({ view }: { view: PartnerView }) {
  const router = useRouter();
  const p = view.plannerName;
  const [screen, setScreen] = useState<Screen>("invite");
  const [answers, setAnswersState] = useState<PersonAnswers>(emptyAnswers());
  const [agree, setAgree] = useState(false);
  const [hardLimits, setHardLimits] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const setA = (x: Partial<PersonAnswers>) => setAnswersState((a) => ({ ...a, ...x }));

  const questionSteps: Screen[] = ["prefs", "restrictions", "availability", ...(view.asksBudget ? (["budget"] as Screen[]) : [])];
  const qi = questionSteps.indexOf(screen);

  async function submit(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/invite/${view.token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  // After responding, or once the plan is chosen.
  if (view.chosen) return <Shell><PlanForPartner view={view} /></Shell>;
  if (view.status === "answered" || view.status === "trusts") {
    return (
      <Shell>
        <PlottieHero scene="garden" />
        <h1>Thanks, you&apos;re all set</h1>
        <p className="lede">{view.status === "answered" ? `${p} will see plans that fit both of you.` : `${p} will plan it.`} When it&apos;s booked, this page will show {view.status === "answered" ? "the details" : "what you need to know"}.</p>
        <div className="card stack-sm">
          <h3>Want to plan one yourself next time?</h3>
          <p className="muted small">Plotosaurus is free. Planning takes about 3 minutes.</p>
          <Link className="btn secondary" href="/">See how it works</Link>
        </div>
      </Shell>
    );
  }
  if (view.status === "expired") {
    return (
      <Shell>
        <PlottieHero scene="night" />
        <h1>The response deadline has passed</h1>
        <p className="lede">{p} is planning the date with their own preferences. You can ask them to extend the deadline.</p>
      </Shell>
    );
  }

  if (screen === "invite") {
    return (
      <Shell>
        <PlottieHero scene="balloons" />
        <h1>{p} is planning a date and wants your input</h1>
        {view.message && <div className="card"><p>{view.message}</p></div>}
        {view.deadline && (
          <div className="card small">
            <b>Please respond by {when(view.deadline)}.</b> If you don&apos;t, {p} will plan it using their own preferences.
          </div>
        )}
        <div className="choices">
          <button className="choice" onClick={() => setScreen("prefs")} style={{ background: "var(--lime-tint)", borderColor: "#b9dc8a" }}>
            <span><b>Answer the questions</b><span>About 2 minutes. Preferences, restrictions and when you&apos;re free.</span></span>
          </button>
          <button className="choice" onClick={() => setScreen("trust")}>
            <span><b>No input. I trust {p} to plan it.</b><span>{p} will plan it using their own preferences.</span></span>
          </button>
        </div>
        <p className="muted small" style={{ textAlign: "center" }}>Planned with Plotosaurus. No account needed. {p} never sees a &ldquo;no&rdquo; on anything private.</p>
      </Shell>
    );
  }

  if (screen === "trust") {
    return (
      <Shell footer={
        <>
          <button className="btn secondary" onClick={() => setScreen("invite")} disabled={busy}>Back</button>
          <button className="btn" disabled={!agree || busy} onClick={() => submit({ choice: "trust", agree: true, hardLimits })}>{busy ? <span className="spinner" /> : "Send"}</button>
        </>
      }>
        <h1>No input, {p} plans it</h1>
        <label className="field">Anything {p} must avoid? <span className="hint">Optional. Allergies, access needs or hard no&apos;s. Plans always follow these.</span>
          <textarea value={hardLimits} maxLength={300} onChange={(e) => setHardLimits(e.target.value)} placeholder="For example: shellfish allergy, no stairs" />
        </label>
        <label className="check card">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>I understand that since I gave no input, I can&apos;t complain about the plan.</span>
        </label>
        {error && <div className="error" role="alert">{error}</div>}
      </Shell>
    );
  }

  const lastQ = qi === questionSteps.length - 1;
  const nextQ = () => {
    if (screen === "availability" && !answers.availability.length) { setError("Pick at least one time that works for you."); return; }
    if (screen === "budget" && answers.budget === undefined) { setError("Enter a budget."); return; }
    setError("");
    if (lastQ) submit({ choice: "answer", answers });
    else { setScreen(questionSteps[qi + 1]); window.scrollTo({ top: 0 }); }
  };
  const backQ = () => { setError(""); setScreen(qi === 0 ? "invite" : questionSteps[qi - 1]); };

  return (
    <Shell step={{ n: qi + 1, total: questionSteps.length }} footer={
      <>
        <button className="btn secondary" onClick={backQ} disabled={busy}>Back</button>
        <button className="btn" onClick={nextQ} disabled={busy}>{busy ? <span className="spinner" /> : lastQ ? "Send answers" : "Next"}</button>
      </>
    }>
      {screen === "prefs" && (
        <>
          <h1>Your preferences</h1>
          <p className="lede">Plans use the more cautious setting of yours and {p}&apos;s on each scale.</p>
          <PreferencesFields a={answers} set={setA} />
        </>
      )}
      {screen === "restrictions" && (<><h1>Restrictions and needs</h1><RestrictionsFields a={answers} set={setA} /></>)}
      {screen === "availability" && (<><h1>When are you free?</h1><Availability value={answers.availability} onChange={(availability) => setA({ availability })} legend="Times that work for you" /></>)}
      {screen === "budget" && (
        <>
          <h1>Budget</h1>
          <p className="lede">{view.payer === "them" ? `You're treating. ${p} won't see this amount.` : `You're splitting. Plans stay within the lower of your two budgets. ${p} won't see your amount.`}</p>
          <MoneyInput label="Budget for the date, for two" hint="Include food, tickets and activities." value={answers.budget} onChange={(budget) => setA({ budget })} presets={BUDGET_PRESETS} />
        </>
      )}
      {error && <div className="error" role="alert">{error}</div>}
    </Shell>
  );
}

function Shell({ children, footer, step }: { children: React.ReactNode; footer?: React.ReactNode; step?: { n: number; total: number } }) {
  return (
    <main className="shell">
      <header className="topbar">
        <Wordmark href={null} />
        {step && <span className="step-count">Step {step.n} of {step.total}</span>}
      </header>
      {step && <Progress step={step.n} total={step.total} />}
      <div className="stack" style={{ gap: 24 }}>{children}</div>
      {footer && <div className="footer-bar"><div className="inner">{footer}</div></div>}
    </main>
  );
}

function PlanForPartner({ view }: { view: PartnerView }) {
  const c = view.chosen!;
  if (c.reveal === "full") {
    return (
      <>
        <PlottieHero scene="fireworks" badge="heart" />
        <h1>Your date with {view.plannerName} is planned</h1>
        <div className="row">
          <a className="btn secondary" href={googleCalendarLink(c.plan)} target="_blank" rel="noopener noreferrer">Google Calendar</a>
          <a className="btn secondary" href={view.icsUrl}>Apple or Outlook</a>
        </div>
        {c.outside && <div className="tip">Bring a layer, part of the evening is outside.</div>}
        <PlanCard plan={c.plan} showCost={!!c.plan.totalEstimate} showBooking={false} />
        <Enjoy name={view.plannerName} token={view.token} />
      </>
    );
  }
  const outfit = OUTFITS.find((o) => o.value === c.outfit)?.label ?? "Come as you are";
  return (
    <>
      <PlottieHero scene="gift" />
      <h1>{view.plannerName} has planned a surprise</h1>
      <div className="card">
        <dl className="kv">
          <dt>When</dt><dd>{formatDay(c.date)}</dd>
          <dt>Time</dt><dd>{c.startTime} to about {c.endTime}</dd>
          <dt>Where</dt><dd>{c.setting === "home" ? "At home" : "Going out"}</dd>
          <dt>Dress code</dt><dd>{outfit}{c.outside ? ". Bring a layer, part of the evening is outside." : ""}</dd>
          {c.cost && <><dt>Estimated cost</dt><dd>{c.cost}</dd></>}
        </dl>
      </div>
      <a className="btn secondary" href={view.icsUrl}>Add to calendar</a>
      <p className="muted small">The rest is a surprise.</p>
      <Enjoy name={view.plannerName} token={view.token} />
    </>
  );
}

function Enjoy({ name, token }: { name: string; token: string }) {
  return (
    <div className="card lime stack" style={{ textAlign: "center", padding: "24px 16px" }}>
      <div className="stack-sm">
        <h2>Enjoy your date with {name}!</h2>
        <p className="muted small">Want to plan the next one? Plotosaurus is free.</p>
      </div>
      <Link className="btn secondary" href="/">Plan a date</Link>
      <p className="small">After your date, <Link href={`/feedback?r=partner&d=${encodeURIComponent(token)}`}>tell us how it went</Link>.</p>
    </div>
  );
}

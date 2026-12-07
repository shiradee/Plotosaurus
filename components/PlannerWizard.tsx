"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { PersonAnswers, PlannerSetup } from "@/lib/types";
import { DEADLINES, DISTANCES, FAMILIARITY, PAYERS, REGIONS, SETTINGS } from "@/lib/options";
import { Wordmark } from "./Brand";
import { BUDGET_PRESETS, SPLURGE_PRESETS, Availability, ChoiceList, MoneyInput, PreferencesFields, Progress, RestrictionsFields, emptyAnswers } from "./Fields";

/** Prefill for "Plan this again": the earlier date's answers, with no day picked yet. */
export interface AgainStart { title: string; setup: PlannerSetup; answers: PersonAnswers; budgetGuess?: number }

type StepId = "names" | "familiarity" | "input" | "payment" | "where" | "prefs" | "restrictions" | "budget" | "send";

const initialSetup: PlannerSetup = {
  plannerName: "",
  partnerName: "",
  familiarity: "getting_to_know",
  wantsInput: true,
  payer: "me",
  setting: "out",
  zip: "",
  distance: 25,
  regions: [],
  sitter: false,
  sitterNote: "",
  overBudget: false,
  overBudgetMax: undefined,
  showPriceToPartner: false,
  message: "",
  deadlineHours: 24,
};

export default function PlannerWizard({ needsInviteCode, startInDemo = false, again }: { needsInviteCode: boolean; startInDemo?: boolean; again?: AgainStart }) {
  const router = useRouter();
  const [setup, setSetupState] = useState<PlannerSetup>(again?.setup ?? initialSetup);
  const [answers, setAnswersState] = useState<PersonAnswers>(again?.answers ?? emptyAnswers());
  const [budgetGuess, setBudgetGuess] = useState<number | undefined>(again?.budgetGuess);
  const [inviteCode, setInviteCode] = useState("");
  const [demo, setDemo] = useState(startInDemo);
  const [i, setI] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (p: Partial<PlannerSetup>) => setSetupState((s) => ({ ...s, ...p }));
  const setA = (p: Partial<PersonAnswers>) => setAnswersState((a) => ({ ...a, ...p }));
  const them = setup.partnerName.trim() || "your date";

  const steps = useMemo<StepId[]>(() => {
    const s: StepId[] = ["names", "familiarity", "input", "payment", "where", "prefs", "restrictions", "budget"];
    if (setup.wantsInput) s.push("send");
    return s;
  }, [setup.wantsInput]);
  const step = steps[i];
  const last = i === steps.length - 1;

  function check(): string {
    if (step === "names") {
      if (!setup.plannerName.trim() || !setup.partnerName.trim()) return "Enter both first names.";
      if (needsInviteCode && !demo && !inviteCode.trim()) return "Enter the invite code you were given, or try the demo.";
    }
    if (step === "where") {
      if (!answers.availability.length) return "Pick at least one time that works for you.";
      if (setup.zip && !/^\d{5}$/.test(setup.zip)) return "Enter a 5-digit ZIP code, or leave it blank.";
    }
    if (step === "budget") {
      if (setup.payer === "them" ? budgetGuess === undefined : answers.budget === undefined) return "Enter a budget.";
      if (setup.overBudget && !setup.overBudgetNoLimit && (setup.overBudgetMax ?? 0) <= (answers.budget ?? 0)) return "The over-budget maximum should be higher than the budget.";
    }
    return "";
  }

  async function next() {
    const msg = check();
    setError(msg);
    if (msg) return;
    if (step === "names" && needsInviteCode && !demo) {
      setBusy(true);
      const r = await fetch("/api/invite-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: inviteCode }) }).catch(() => null);
      setBusy(false);
      if (!r || !r.ok) {
        setError(r?.status === 403 ? "That invite code doesn't match. Check the code you were sent." : "Something went wrong. Try again.");
        return;
      }
    }
    if (!last) {
      setI(i + 1);
      window.scrollTo({ top: 0 });
      return;
    }
    setBusy(true);
    try {
      const planner = { ...answers };
      if (setup.payer === "them") delete planner.budget;
      const res = await fetch("/api/dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: demo ? undefined : inviteCode || undefined, demo: demo || undefined, setup: { ...setup, zip: setup.zip.trim() }, planner, plannerBudgetGuess: setup.payer === "them" ? budgetGuess : undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      router.push(`/p/${data.plannerToken}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const back = () => { setError(""); if (i > 0) setI(i - 1); else router.push(startInDemo ? "/demo" : "/"); };
  const payingSelf = setup.payer === "me" || setup.payer === "undecided" || setup.payer === "both";

  return (
    <main className="shell">
      <header className="topbar">
        <Wordmark />
        <span className="step-count">Step {i + 1} of {steps.length}</span>
      </header>
      <Progress step={i + 1} total={steps.length} />

      <div className="stack" style={{ gap: 24 }}>
        {step === "names" && (
          <>
            {again && (
              <div className="notice stack-sm">
                <p><b>Same places, new day?</b></p>
                <p className="small">We filled in your answers from &ldquo;{again.title}&rdquo;. Pick a new day on the When and where step, and change anything else, like who the date is with.</p>
              </div>
            )}
            <h1>Who&apos;s the date with?</h1>
            <label className="field">Your first name
              <input type="text" value={setup.plannerName} maxLength={40} autoComplete="given-name" onChange={(e) => set({ plannerName: e.target.value })} />
            </label>
            <label className="field">Their first name
              <input type="text" value={setup.partnerName} maxLength={40} autoComplete="off" onChange={(e) => set({ partnerName: e.target.value })} />
            </label>
            {needsInviteCode && !startInDemo && (demo ? (
              <div className="notice stack-sm" style={{ marginTop: 4 }}>
                <p><b>You&apos;re trying the demo.</b> You&apos;ll go through every step and see sample plans, not plans made for you and {them}.</p>
                <p className="small"><button type="button" className="btn link" style={{ padding: 0 }} onClick={() => setDemo(false)}>I have an invite code</button></p>
              </div>
            ) : (
              <div className="stack-sm" style={{ borderTop: "1px solid var(--line)", paddingTop: 20 }}>
                <label className="field">Invite code <span className="hint">Plotosaurus is in a private test. Use the code you were sent.</span>
                  <input type="text" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} autoComplete="off" autoCapitalize="none" />
                </label>
                <p className="small muted">No code? <button type="button" className="btn link" style={{ padding: 0, display: "inline" }} onClick={() => { setDemo(true); setError(""); }}>Try the demo</button> or <a href="/interest">join the interest list</a>.</p>
              </div>
            ))}
          </>
        )}

        {step === "familiarity" && (
          <>
            <h1>How well do you know {them}?</h1>
            <ChoiceList value={setup.familiarity} onChange={(familiarity) => set({ familiarity, wantsInput: familiarity !== "know_well" ? true : setup.wantsInput })}
              options={FAMILIARITY.map((f) => ({ value: f.value, label: f.label }))} />
            <p className="muted">Early dates get public, easy-to-talk places and an easy end time. Couples who know each other well get more new things to try.</p>
          </>
        )}

        {step === "input" && (
          <>
            <h1>Do you want {them}&apos;s input?</h1>
            <ChoiceList value={setup.wantsInput} onChange={(wantsInput) => set({ wantsInput })} options={[
              { value: true, label: "Yes, send them a link", hint: setup.familiarity !== "know_well" ? "Recommended, since you're still getting to know each other." : "They answer a few questions. No account needed." },
              { value: false, label: "No, I'll plan it myself", hint: "Plans use only your answers." },
            ]} />
            <details className="tooltip">
              <summary>What will {them} see?</summary>
              <ol>
                <li>Your message and the response deadline.</li>
                <li>A choice: answer the questions (about 2 minutes), or choose &ldquo;No input. I trust {setup.plannerName || "you"} to plan it.&rdquo;</li>
                <li>Their preferences, restrictions and when they&apos;re free. If they&apos;re paying, we&apos;ll also ask for their budget.</li>
                <li>A confirmation. They never see your budget.</li>
              </ol>
            </details>
          </>
        )}

        {step === "payment" && (
          <>
            <h1>Who&apos;s paying?</h1>
            <ChoiceList value={setup.payer} onChange={(payer) => set({ payer })} options={PAYERS.map((p) => ({ value: p.value, label: p.label }))} />
            {setup.payer === "them" && <p className="muted">{setup.wantsInput ? `${them} sets the budget on their link. You'll still enter a best guess in case they don't answer.` : "You'll enter a best guess of their budget."}</p>}
            {setup.payer === "both" && setup.wantsInput && <p className="muted">You each enter a budget. Plans stay within the lower one.</p>}
          </>
        )}

        {step === "where" && (
          <>
            <h1>When and where</h1>
            <Availability value={answers.availability} onChange={(availability) => setA({ availability })} />
            <ChoiceList legend="Going out or staying in?" value={setup.setting} onChange={(setting) => set({ setting })} options={SETTINGS.map((s) => ({ value: s.value, label: s.label }))} />
            {setup.setting !== "home" && (
              <>
                <label className="field">Starting ZIP code <span className="hint">Optional. Plans measure distance from here.</span>
                  <input type="text" inputMode="numeric" maxLength={5} value={setup.zip} onChange={(e) => set({ zip: e.target.value.replace(/\D/g, "") })} placeholder="92101" />
                </label>
                <fieldset>
                  <legend>How far will you go?</legend>
                  <div className="chips">
                    {DISTANCES.map((d) => (
                      <button key={d.value} type="button" className="chip" aria-pressed={setup.distance === d.value} onClick={() => set({ distance: d.value })}>{d.label}</button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend>Area <span className="hint">Optional</span></legend>
                  <div className="chips">
                    {REGIONS.map((r) => (
                      <button key={r.value} type="button" className="chip" aria-pressed={setup.regions.includes(r.value)}
                        onClick={() => set({ regions: setup.regions.includes(r.value) ? setup.regions.filter((x) => x !== r.value) : [...setup.regions, r.value] })}>{r.label}</button>
                    ))}
                  </div>
                </fieldset>
                <label className="toggle check" style={{ justifyContent: "flex-start" }}>
                  <input type="checkbox" checked={setup.sitter} onChange={(e) => set({ sitter: e.target.checked })} />
                  <span>Someone needs a babysitter or pet sitter<br /><span className="hint">After you book, we&apos;ll draft a text asking them to cover those hours.</span></span>
                </label>
                {setup.sitter && (
                  <label className="field">Sitter&apos;s name <span className="hint">Optional</span>
                    <input type="text" value={setup.sitterNote} maxLength={60} onChange={(e) => set({ sitterNote: e.target.value })} />
                  </label>
                )}
              </>
            )}
          </>
        )}

        {step === "prefs" && (
          <>
            <h1>Your preferences</h1>
            <p className="lede">{setup.wantsInput ? `If ${them} answers too, plans use the more cautious setting on each scale.` : "Plans follow these settings."}</p>
            <PreferencesFields a={answers} set={setA} />
          </>
        )}

        {step === "restrictions" && (
          <>
            <h1>Restrictions and needs</h1>
            <RestrictionsFields a={answers} set={setA} />
          </>
        )}

        {step === "budget" && (
          <>
            <h1>Budget</h1>
            {setup.payer === "them" ? (
              <MoneyInput label={`Best guess of ${them}'s budget for two`} hint={setup.wantsInput ? "Used only if they choose no input or miss the deadline." : undefined} value={budgetGuess} onChange={setBudgetGuess} presets={BUDGET_PRESETS} />
            ) : (
              <MoneyInput label={setup.payer === "both" ? "Your budget for the date, for two" : "Budget for the date, for two"} hint="Include food, tickets and activities." value={answers.budget} onChange={(budget) => setA({ budget })} presets={BUDGET_PRESETS} />
            )}
            {payingSelf && setup.payer !== "both" && (
              <>
                <label className="toggle check" style={{ justifyContent: "flex-start" }}>
                  <input type="checkbox" checked={setup.overBudget} onChange={(e) => set({ overBudget: e.target.checked })} />
                  <span>Include one over-budget option<br /><span className="hint">One of the three plans can spend more on a standout, like great seats or a hard-to-get table.</span></span>
                </label>
                {setup.overBudget && (
                  <div className="stack-sm">
                    {!setup.overBudgetNoLimit && <MoneyInput label="Over-budget maximum" value={setup.overBudgetMax} onChange={(overBudgetMax) => set({ overBudgetMax })} presets={SPLURGE_PRESETS} />}
                    <label className="toggle check" style={{ justifyContent: "flex-start" }}>
                      <input type="checkbox" checked={!!setup.overBudgetNoLimit} onChange={(e) => set({ overBudgetNoLimit: e.target.checked })} />
                      <span>No limit<br /><span className="hint">See what money-is-no-object looks like: private charters, chef&apos;s tables, suites.</span></span>
                    </label>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {step === "send" && (
          <>
            <h1>Message for {them}</h1>
            <label className="field">Message <span className="hint">Optional. Shown at the top of their link.</span>
              <textarea value={setup.message} maxLength={500} placeholder={`Want to go out this week? Tell me what you're in the mood for.`} onChange={(e) => set({ message: e.target.value })} />
            </label>
            <fieldset>
              <legend>Response deadline</legend>
              <div className="chips">
                {DEADLINES.map((d) => (
                  <button key={d.value} type="button" className="chip" aria-pressed={setup.deadlineHours === d.value} onClick={() => set({ deadlineHours: d.value as 4 | 24 | 48 })}>{d.label}</button>
                ))}
              </div>
              <p className="muted">If {them} doesn&apos;t respond in time, plans use your answers.</p>
            </fieldset>
            <p className="muted">On the next screen you&apos;ll get the link to share by text. Plotosaurus doesn&apos;t send texts for you.</p>
          </>
        )}

        {error && <div className="error" role="alert">{error}</div>}
      </div>

      <div className="footer-bar">
        <div className="inner">
          <button type="button" className="btn secondary" onClick={back} disabled={busy}>Back</button>
          <button type="button" className="btn" onClick={next} disabled={busy}>
            {busy ? <span className="spinner" aria-label="Saving" /> : last ? (setup.wantsInput ? "Get link" : "Make plans") : "Next"}
          </button>
        </div>
      </div>
    </main>
  );
}

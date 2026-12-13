"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { PersonAnswers, PlannerSetup } from "@/lib/types";
import { DISTANCES, FAMILIARITY, ROUTES, OUTFITS, PAYERS, PLAY_LEVELS, SCALES, SETTINGS, STYLE_PRESETS, normalizeDistance } from "@/lib/options";
import { Wordmark } from "./Brand";
import { BUDGET_PRESETS, SPLURGE_PRESETS, Availability, ChoiceList, MoneyInput, NeedsRows, PreferencesFields, Progress, emptyAnswers } from "./Fields";

/** Prefill for "Plan this again": the earlier date's answers, with no day picked yet. */
export interface AgainStart { title: string; setup: PlannerSetup; answers: PersonAnswers; budgetGuess?: number }

type StepId = "about" | "when" | "style";

const initialSetup: PlannerSetup = {
  plannerName: "",
  partnerName: "",
  familiarity: "getting_to_know",
  wantsInput: true,
  payer: "me",
  setting: "out",
  zip: "",
  distance: 40,
  route: "one_area",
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
  const [setup, setSetupState] = useState<PlannerSetup>(() => (again ? { ...again.setup, distance: normalizeDistance(again.setup.distance) } : initialSetup));
  const [answers, setAnswersState] = useState<PersonAnswers>(again?.answers ?? emptyAnswers());
  const [budgetGuess, setBudgetGuess] = useState<number | undefined>(again?.budgetGuess);
  const [inviteCode, setInviteCode] = useState("");
  const [demo, setDemo] = useState(startInDemo);
  const [i, setI] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);

  const set = (p: Partial<PlannerSetup>) => setSetupState((s) => ({ ...s, ...p }));
  const setA = (p: Partial<PersonAnswers>) => setAnswersState((a) => ({ ...a, ...p }));
  const them = setup.partnerName.trim() || "your date";

  const steps = useMemo<StepId[]>(() => ["about", "when", "style"], []);
  const step = steps[i];
  const last = i === steps.length - 1;

  function check(): string {
    if (step === "about") {
      if (!setup.plannerName.trim() || !setup.partnerName.trim()) return "Enter both first names.";
      if (needsInviteCode && !demo && !inviteCode.trim()) return "Enter the invite code you were given, or try the demo.";
    }
    if (step === "when") {
      if (!answers.availability.length) return "Pick at least one time that works for you.";
      if (setup.zip && !/^\d{5}$/.test(setup.zip)) return "Enter a 5-digit ZIP code, or leave it blank.";
      if (setup.payer === "them" ? budgetGuess === undefined : answers.budget === undefined) return "Enter a budget.";
      if (setup.overBudget && !setup.overBudgetNoLimit && (setup.overBudgetMax ?? 0) <= (answers.budget ?? 0)) return "The over-budget maximum should be higher than the budget.";
    }
    return "";
  }

  async function next() {
    const msg = check();
    setError(msg);
    if (msg) return;
    if (step === "about" && needsInviteCode && !demo) {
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
  const preset = STYLE_PRESETS.find((p) => SCALES.every((sc) => p.scales[sc.key] === answers.scales[sc.key]) && p.outfit === answers.outfit && p.playLevel === answers.playLevel)?.id;
  const styleSummary = [
    ...SCALES.map((sc) => `${sc.label.replace(" level", "")} ${answers.scales[sc.key]}`),
    OUTFITS.find((o) => o.value === answers.outfit)?.label,
    `Games: ${PLAY_LEVELS[answers.playLevel]?.label}`,
  ].join(" · ");
  const payingSelf = setup.payer === "me" || setup.payer === "undecided" || setup.payer === "both";

  return (
    <main className="shell">
      <header className="topbar">
        <Wordmark />
        <span className="step-count">Step {i + 1} of {steps.length}</span>
      </header>
      <Progress step={i + 1} total={steps.length} />

      <div className="stack" style={{ gap: 24 }}>
        {step === "about" && (
          <>
            {again && (
              <div className="notice stack-sm">
                <p><b>Same places, new day?</b></p>
                <p className="small">We filled in your answers from &ldquo;{again.title}&rdquo;. Pick a new day on the next step, and change anything else, like who the date is with.</p>
              </div>
            )}
            <h1>About the date</h1>
            <div className="stack-sm">
              <label className="field">Your first name
                <input type="text" value={setup.plannerName} maxLength={40} autoComplete="given-name" onChange={(e) => set({ plannerName: e.target.value })} />
              </label>
              <label className="field">Their first name
                <input type="text" value={setup.partnerName} maxLength={40} autoComplete="off" onChange={(e) => set({ partnerName: e.target.value })} />
              </label>
            </div>
            <ChipChoice legend={`How well do you know ${them}?`} value={setup.familiarity}
              onChange={(familiarity) => set({ familiarity, wantsInput: familiarity !== "know_well" ? true : setup.wantsInput })}
              options={FAMILIARITY.map((f) => ({ value: f.value, label: f.label }))}
              note="Early dates get public, easy-to-talk places and an easy end time. Couples who know each other well get more new things to try." />
            <div className="stack-sm">
              <ChipChoice legend={`Ask ${them} for input?`} hint={setup.familiarity !== "know_well" ? "Recommended, since you're still getting to know each other." : "They answer a few questions. No account needed."}
                value={setup.wantsInput} onChange={(wantsInput) => set({ wantsInput })}
                options={[{ value: true, label: "Yes, send them a link" }, { value: false, label: "No, I'll plan it myself" }]} />
              <details className="tooltip">
                <summary>What will {them} see?</summary>
                <ol>
                  <li>Your message and the response deadline. You write these after this step, when you get the link.</li>
                  <li>A choice: answer the questions (about 2 minutes), or choose &ldquo;No input. I trust {setup.plannerName || "you"} to plan it.&rdquo;</li>
                  <li>Their preferences, restrictions and when they&apos;re free. If they&apos;re paying, we&apos;ll also ask for their budget.</li>
                  <li>A confirmation. They never see your budget.</li>
                </ol>
              </details>
            </div>
            <ChipChoice legend="Who's paying?" value={setup.payer} onChange={(payer) => set({ payer })}
              options={PAYERS.map((p) => ({ value: p.value, label: p.label }))}
              note={setup.payer === "them" ? (setup.wantsInput ? `${them} sets the budget on their link. You'll still enter a best guess in case they don't answer.` : "You'll enter a best guess of their budget.") : setup.payer === "both" && setup.wantsInput ? "You each enter a budget. Plans stay within the lower one." : undefined} />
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

        {step === "when" && (
          <>
            <h1>When, where and budget</h1>
            <Availability value={answers.availability} onChange={(availability) => setA({ availability })} />
            <ChipChoice legend="Going out or staying in?" value={setup.setting} onChange={(setting) => set({ setting })} options={SETTINGS.map((s) => ({ value: s.value, label: s.label }))} />
            {setup.setting !== "home" && (
              <>
                <div className="stack-sm">
                  <ChoiceList legend="How far will you travel?" value={setup.distance} onChange={(distance) => set({ distance })}
                    options={DISTANCES.map((d) => ({ value: d.value, label: d.label, hint: d.hint }))} />
                  {setup.distance === 90 && !answers.availability.some((s) => s.time === "allday") && (
                    <p className="notice small">At least one plan will be a day trip in this range. Pick an All day time above to leave room for the drive.</p>
                  )}
                  {setup.distance !== 10 && (
                    <ChipChoice legend="Stops" value={setup.route ?? "one_area"} onChange={(route) => set({ route })}
                      options={ROUTES.map((r) => ({ value: r.value, label: r.label }))}
                      note={ROUTES.find((r) => r.value === (setup.route ?? "one_area"))?.hint} />
                  )}
                  {zipOpen ? (
                    <label className="field">Starting ZIP code <span className="hint">Optional. Plans measure distance from here.</span>
                      <input type="text" inputMode="numeric" maxLength={5} value={setup.zip} autoFocus onChange={(e) => set({ zip: e.target.value.replace(/\D/g, "") })} placeholder="92101" />
                    </label>
                  ) : (
                    <p className="small muted">Starting from <b>{setup.zip || "San Diego"}</b> · <button type="button" className="btn link" style={{ padding: 0, display: "inline" }} onClick={() => setZipOpen(true)}>{setup.zip ? "Change" : "Add a ZIP code"}</button></p>
                  )}
                </div>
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
            <div className="stack-sm" style={{ borderTop: "1px solid var(--line)", paddingTop: 20 }}>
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
            </div>
          </>
        )}

        {step === "style" && (
          <>
            <h1>What kind of date?</h1>
            <ChoiceList legend="Pick a starting point" value={preset} onChange={(id) => {
              const p = STYLE_PRESETS.find((x) => x.id === id);
              if (p) setA({ scales: { ...p.scales }, outfit: p.outfit, playLevel: p.playLevel });
            }} options={STYLE_PRESETS.map((p) => ({ value: p.id, label: p.label, hint: p.hint }))} />
            <details className="tooltip">
              <summary>Fine-tune</summary>
              <p className="small muted" style={{ margin: "8px 0 16px" }}>{styleSummary}</p>
              <PreferencesFields a={answers} set={setA} />
            </details>
            {setup.wantsInput && <p className="small muted">If {them} answers too, plans use the more cautious setting on each scale.</p>}
            <NeedsRows a={answers} set={setA} />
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

/** A single choice shown as chips, for short options. */
function ChipChoice<T extends string | boolean>({ legend, hint, note, value, onChange, options }: {
  legend: string; hint?: string; note?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[];
}) {
  return (
    <fieldset>
      <legend>{legend}{hint && <span className="hint"> {hint}</span>}</legend>
      <div className="chips" role="radiogroup" aria-label={legend}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" className="chip" aria-checked={value === o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
      {note && <p className="small muted" style={{ margin: 0 }}>{note}</p>}
    </fieldset>
  );
}

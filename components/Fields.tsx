"use client";
// Form building blocks shared by the planner and partner flows.
import { useId, useState } from "react";
import type { PersonAnswers, Scales, Slot, YesNo } from "@/lib/types";
import { ACCESS_CHOICES, AVOID_CHOICES, FOOD_CHOICES, OUTFITS, PLAY_LEVELS, SCALES, STYLE_PRESETS, TIMES, nextSevenDays, slotKey } from "@/lib/options";

export function ChoiceList<T extends string | number | boolean>({
  legend, value, onChange, options,
}: {
  legend?: string;
  value: T | undefined;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
}) {
  return (
    <fieldset>
      {legend && <legend>{legend}</legend>}
      <div className="choices" role="radiogroup">
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" className="choice" aria-checked={value === o.value} disabled={o.disabled} onClick={() => onChange(o.value)}>
            <span style={{ color: "inherit" }}>
              <b>{o.label}</b>
              {o.hint && <span>{o.hint}</span>}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Pick one of three or more answers from a dropdown. Two answers use RadioField; several answers use Chips. */
export function SelectField<T extends string | number | boolean>({ label, hint, note, placeholder, value, onChange, options }: {
  label: string; hint?: string; note?: string; placeholder?: string; value: T | undefined; onChange: (v: T) => void; options: readonly { value: T; label: string }[];
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, note && `${id}-note`].filter(Boolean).join(" ");
  return (
    <div className="select-field">
      <label htmlFor={id}>{label}</label>
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      <select id={id} aria-describedby={described || undefined} value={value === undefined ? "" : String(value)}
        onChange={(e) => { const o = options.find((x) => String(x.value) === e.target.value); if (o) onChange(o.value); }}>
        {value === undefined && <option value="" disabled>{placeholder ?? "Choose one"}</option>}
        {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
      </select>
      {note && <p className="small muted" id={`${id}-note`}>{note}</p>}
    </div>
  );
}

/** Pick one of two answers with radio buttons, so both stay visible. */
export function RadioField<T extends string | number | boolean>({ label, hint, note, value, onChange, options }: {
  label: string; hint?: string; note?: string; value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[];
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, note && `${id}-note`].filter(Boolean).join(" ");
  return (
    <fieldset className="radio-field" aria-describedby={described || undefined}>
      <legend>{label}</legend>
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {options.map((o) => (
        <label key={String(o.value)}>
          <input type="radio" name={id} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
      {note && <p className="small muted" id={`${id}-note`}>{note}</p>}
    </fieldset>
  );
}

/** Pick any number of answers. Questions that take one answer use SelectField or RadioField. */
export function Chips({ legend, hint, options, value, onChange, addOwn = true }: {
  legend: string; hint?: string; options: string[]; value: string[]; onChange: (v: string[]) => void; addOwn?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const all = [...options, ...value.filter((v) => !options.includes(v))];
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o]);
  const add = () => {
    const t = draft.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setDraft("");
  };
  return (
    <fieldset>
      <legend>{legend}{hint && <span className="hint"> {hint}</span>}</legend>
      <div className="chips">
        {all.map((o) => (
          <button key={o} type="button" className="chip" aria-pressed={value.includes(o)} onClick={() => toggle(o)}>{o}</button>
        ))}
      </div>
      {addOwn && (
        <div className="add-own">
          <input type="text" value={draft} placeholder="Add your own" aria-label={`Add your own: ${legend}`} maxLength={60}
            onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
          <button type="button" className="btn secondary small" onClick={add} disabled={!draft.trim()}>Add</button>
        </div>
      )}
    </fieldset>
  );
}

export function ScaleInputs({ value, onChange }: { value: Scales; onChange: (v: Scales) => void }) {
  return (
    <div className="stack">
      {SCALES.map((s) => (
        <div className="scale" key={s.key} role="group" aria-label={s.label}>
          <div className="scale-head"><span>{s.label}</span></div>
          <div className="scale-stops">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-pressed={value[s.key] === n} aria-label={`${s.label} ${n} of 5`} onClick={() => onChange({ ...value, [s.key]: n })}>{n}</button>
            ))}
          </div>
          <div className="scale-ends"><span>{s.left}</span><span>{s.right}</span></div>
        </div>
      ))}
    </div>
  );
}

export function Availability({ value, onChange, legend = "When are you free?" }: { value: Slot[]; onChange: (v: Slot[]) => void; legend?: string }) {
  const days = nextSevenDays();
  const has = (s: Slot) => value.some((v) => slotKey(v) === slotKey(s));
  const toggle = (s: Slot) => onChange(has(s) ? value.filter((v) => slotKey(v) !== slotKey(s)) : [...value, s]);
  return (
    <fieldset>
      <legend>{legend}<span className="hint"> Pick every time that works in the next 7 days.</span></legend>
      <div className="avail">
        {days.map((d) => (
          <div key={d.date} style={{ display: "contents" }}>
            <span className="day">{d.label}</span>
            {TIMES.map((t) => {
              const s = { date: d.date, time: t.value };
              return (
                <button key={t.value} type="button" className="chip" aria-pressed={has(s)} aria-label={`${d.label}, ${t.label}`} onClick={() => toggle(s)}>{t.label}</button>
              );
            })}
          </div>
        ))}
      </div>
    </fieldset>
  );
}

export function PlayLevel({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <ChoiceList legend="Games and prompts" value={value} onChange={onChange}
      options={PLAY_LEVELS.map((p) => ({ value: p.value, label: p.label, hint: p.hint }))} />
  );
}

export function OutfitChoice({ value, onChange }: { value: PersonAnswers["outfit"]; onChange: (v: PersonAnswers["outfit"]) => void }) {
  return <SelectField label="Dress code" value={value} onChange={onChange} options={OUTFITS} />;
}

const YES_NO_ANY: { value: YesNo; label: string }[] = [
  { value: "any", label: "No preference" }, { value: "yes", label: "Yes" }, { value: "no", label: "No" },
];

export function PartyFavors({ alcohol, cannabis, onChange }: { alcohol: YesNo; cannabis: YesNo; onChange: (a: YesNo, c: YesNo) => void }) {
  return (
    <fieldset>
      <legend>Party favors <span className="hint">If anyone says No to alcohol, the whole plan is alcohol-free. Cannabis is only included if everyone says Yes.</span></legend>
      <SelectField label="Alcohol" value={alcohol} onChange={(a) => onChange(a, cannabis)} options={YES_NO_ANY} />
      <SelectField label="Cannabis (21+)" value={cannabis} onChange={(c) => onChange(alcohol, c)} options={YES_NO_ANY} />
    </fieldset>
  );
}

export const BUDGET_PRESETS = [50, 100, 200, 500, 1000];
export const SPLURGE_PRESETS = [1500, 2500, 5000];

export function MoneyInput({ label, hint, value, onChange, presets }: { label: string; hint?: string; value: number | undefined; onChange: (v: number | undefined) => void; presets?: number[] }) {
  return (
    <div className="stack-sm">
      <label className="field">
        {label}
        {hint && <span className="hint">{hint}</span>}
        <span className="money">
          <span>$</span>
          <input type="number" inputMode="numeric" min={0} step={10} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)))} />
        </span>
      </label>
      {presets && (
        <div className="chips" role="group" aria-label={`${label}: quick picks`}>
          {presets.map((n) => (
            <button key={n} type="button" className="chip" aria-pressed={value === n} onClick={() => onChange(n)}>${n.toLocaleString("en-US")}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} aria-label={`Step ${step} of ${total}`}>
      <i style={{ width: `${(step / total) * 100}%` }} />
    </div>
  );
}

export function emptyAnswers(): PersonAnswers {
  return {
    scales: { energy: 3, risk: 3, noise: 3, venue: 3, flavor: 3 },
    outfit: "as_you_are",
    playLevel: 1,
    alcohol: "any",
    cannabis: "any",
    avoid: [],
    access: [],
    food: [],
    notes: "",
    availability: [],
  };
}

export function PreferencesFields({ a, set }: { a: PersonAnswers; set: (p: Partial<PersonAnswers>) => void }) {
  return (
    <div className="stack" style={{ gap: 24 }}>
      <ScaleInputs value={a.scales} onChange={(scales) => set({ scales })} />
      <OutfitChoice value={a.outfit} onChange={(outfit) => set({ outfit })} />
      <PlayLevel value={a.playLevel} onChange={(playLevel) => set({ playLevel })} />
    </div>
  );
}

/** The style presets, with every scale, dress code and games under Fine-tune. Both the planner and the partner see this. */
export function StyleFields({ a, set }: { a: PersonAnswers; set: (p: Partial<PersonAnswers>) => void }) {
  const preset = STYLE_PRESETS.find((p) => SCALES.every((sc) => p.scales[sc.key] === a.scales[sc.key]) && p.outfit === a.outfit && p.playLevel === a.playLevel)?.id;
  const summary = [
    ...SCALES.map((sc) => `${sc.label.replace(" level", "")} ${a.scales[sc.key]}`),
    OUTFITS.find((o) => o.value === a.outfit)?.label,
    `Games: ${PLAY_LEVELS[a.playLevel]?.label}`,
  ].join(" · ");
  return (
    <>
      <ChoiceList legend="Pick a starting point" value={preset} onChange={(id) => {
        const p = STYLE_PRESETS.find((x) => x.id === id);
        if (p) set({ scales: { ...p.scales }, outfit: p.outfit, playLevel: p.playLevel });
      }} options={STYLE_PRESETS.map((p) => ({ value: p.id, label: p.label, hint: p.hint }))} />
      <details className="tooltip">
        <summary>Fine-tune</summary>
        <p className="small muted" style={{ margin: "8px 0 16px" }}>{summary}</p>
        <PreferencesFields a={a} set={set} />
      </details>
    </>
  );
}

export function RestrictionsFields({ a, set }: { a: PersonAnswers; set: (p: Partial<PersonAnswers>) => void }) {
  return (
    <div className="stack" style={{ gap: 24 }}>
      <Chips legend="Things to avoid" options={AVOID_CHOICES} value={a.avoid} onChange={(avoid) => set({ avoid })} />
      <Chips legend="Accessibility needs" hint="Always followed." options={ACCESS_CHOICES} value={a.access} onChange={(access) => set({ access })} />
      <Chips legend="Food preferences and allergies" options={FOOD_CHOICES} value={a.food} onChange={(food) => set({ food })} />
      <PartyFavors alcohol={a.alcohol} cannabis={a.cannabis} onChange={(alcohol, cannabis) => set({ alcohol, cannabis })} />
      <label className="field">
        Anything else? <span className="hint">Optional. For example, a place you love or one you never want to go back to.</span>
        <textarea value={a.notes} maxLength={500} onChange={(e) => set({ notes: e.target.value })} />
      </label>
    </div>
  );
}

const listOr = (v: string[], empty = "None added") => (v.length ? (v.length > 2 ? `${v.slice(0, 2).join(", ")} +${v.length - 2}` : v.join(", ")) : empty);
const favorsSummary = (a: YesNo, c: YesNo) => {
  if (a === "any" && c === "any") return "No preference";
  const part = (label: string, v: YesNo) => (v === "any" ? "" : `${label} ${v === "yes" ? "OK" : "no"}`);
  return [part("Alcohol", a), part("Cannabis", c)].filter(Boolean).join(", ");
};

/** Restrictions and needs as rows that show their current value and open in place. */
export function NeedsRows({ a, set }: { a: PersonAnswers; set: (p: Partial<PersonAnswers>) => void }) {
  return (
    <fieldset>
      <legend>Essential needs <span className="hint">Optional. Open a row to add.</span></legend>
      <div className="rows">
        <details>
          <summary>Accessibility<span>{listOr(a.access)}</span></summary>
          <div className="row-body quiet"><Chips legend="Accessibility needs" options={ACCESS_CHOICES} value={a.access} onChange={(access) => set({ access })} /></div>
        </details>
        <details>
          <summary>Food and allergies<span>{listOr(a.food)}</span></summary>
          <div className="row-body quiet"><Chips legend="Food preferences and allergies" options={FOOD_CHOICES} value={a.food} onChange={(food) => set({ food })} /></div>
        </details>
        <details>
          <summary>Things to avoid<span>{listOr(a.avoid)}</span></summary>
          <div className="row-body quiet"><Chips legend="Things to avoid" options={AVOID_CHOICES} value={a.avoid} onChange={(avoid) => set({ avoid })} /></div>
        </details>
        <details>
          <summary>Alcohol and cannabis<span>{favorsSummary(a.alcohol, a.cannabis)}</span></summary>
          <div className="row-body"><PartyFavors alcohol={a.alcohol} cannabis={a.cannabis} onChange={(alcohol, cannabis) => set({ alcohol, cannabis })} /></div>
        </details>
        <details>
          <summary>Anything else?<span>{a.notes.trim() ? "Added" : "Optional"}</span></summary>
          <div className="row-body">
            <label className="field">
              <span className="hint">For example, a place you love, one you never want to go back to, or an area you prefer.</span>
              <textarea value={a.notes} maxLength={500} onChange={(e) => set({ notes: e.target.value })} />
            </label>
          </div>
        </details>
      </div>
    </fieldset>
  );
}

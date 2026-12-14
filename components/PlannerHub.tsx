"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DateRecord, PartnerStatus, Plan, StopRef } from "@/lib/types";
import { MAX_MIXES, MAX_MIX_STOPS, MIN_MIX_STOPS } from "@/lib/mix-limits";
import { DEADLINES, FEEDBACK_REASONS, OUTFITS, formatDay } from "@/lib/options";
import { bookingLink, googleCalendarLink } from "@/lib/links";
import { PlottieHero, Wordmark } from "./Brand";
import { PlanCard } from "./PlanCard";
import SignInForm from "./SignInForm";
import SurfingPlottie from "./SurfingPlottie";
import { rememberDate } from "@/lib/device";
import { CalendarInvite, ReservationRow } from "./BookingCall";
import { LAYER_TIP, canPickAnother, isActive, isOutside, planWithBookings } from "@/lib/booking-shared";
import { ReuseDate, SaveOption } from "./PlanActions";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function useCopy() {
  const [copied, setCopied] = useState("");
  const copy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 2000); } catch { /* clipboard blocked */ }
  };
  return { copied, copy };
}

const smsHref = (body: string) => `sms:?&body=${encodeURIComponent(body)}`;

export default function PlannerHub({ rec, status, partnerUrl, icsUrl, saved, canCall = false }: { rec: DateRecord; status: PartnerStatus; partnerUrl: string; icsUrl: string; saved: boolean; canCall?: boolean }) {
  const router = useRouter();
  const them = rec.setup.partnerName;
  const [action, setAction] = useState("");
  const busy = action === "plans";
  const [error, setError] = useState("");
  const started = useRef(false);
  const [viewOptions, setViewOptions] = useState(false); // after choosing: looking at the other options again

  // Remember this date in the browser so it shows under My dates on this device.
  useEffect(() => rememberDate(rec.plannerToken, rec.setup.partnerName), [rec.plannerToken, rec.setup.partnerName]);

  const post = useCallback(async (path: string, body: unknown = {}) => {
    setAction(path);
    setError("");
    try {
      const res = await fetch(`/api/dates/${rec.plannerToken}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
      router.refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setAction("");
    }
  }, [rec.plannerToken, router]);

  // While waiting on the partner, check for their answer every 15 seconds.
  useEffect(() => {
    if (status !== "waiting" || rec.rounds.length) return;
    const t = setInterval(() => router.refresh(), 15000);
    return () => clearInterval(t);
  }, [status, rec.rounds.length, router]);

  // While Plottie is waiting to call or on a call, check for the result every 10 seconds.
  const calling = (rec.bookings ?? []).some(isActive);
  useEffect(() => {
    if (!calling) return;
    const t = setInterval(() => router.refresh(), 10000);
    return () => clearInterval(t);
  }, [calling, router]);

  // Make the first options automatically once there's nothing to wait for.
  const ready = status === "answered" || status === "trusts" || status === "not_invited";
  useEffect(() => {
    if (ready && !rec.rounds.length && !started.current) {
      started.current = true;
      post("plans");
    }
  }, [ready, rec.rounds.length, post]);

  let body: React.ReactNode;
  const choose: Choose = async (round, index, reveal, shareCost) => {
    if (await post("choose", { round, index, reveal, shareCost })) { setViewOptions(false); window.scrollTo({ top: 0 }); }
  };
  const options = <Options rec={rec} busy={busy} action={action} onMore={(reasons, text) => post("plans", { reasons, text })} onMix={(stops, note) => post("mix", { stops, note })} onChoose={choose}
    onBack={rec.chosen ? () => { setViewOptions(false); window.scrollTo({ top: 0 }); } : undefined} />;
  if (rec.chosen && viewOptions) body = options;
  else if (rec.chosen) body = <Confirmed rec={rec} partnerUrl={partnerUrl} icsUrl={icsUrl} saved={saved} canCall={canCall} onOptions={() => { setViewOptions(true); window.scrollTo({ top: 0 }); }} />;
  else if (rec.rounds.length) body = <>{status !== "expired" && <Outcome rec={rec} status={status} />}{options}</>;
  else if (status === "waiting") body = <Waiting rec={rec} partnerUrl={partnerUrl} busy={busy} onSkip={() => post("plans")} />;
  else body = (
    <div className="stack">
      <Outcome rec={rec} status={status} />
      {status === "expired" && !action && (
        <div className="row">
          <button className="btn secondary" onClick={() => post("extend")}>Extend 24 hours</button>
          <button className="btn" onClick={() => post("plans")}>Make plans now</button>
        </div>
      )}
      {busy && <Making />}
      {!busy && error && ready && <button className="btn" onClick={() => post("plans")}>Try again</button>}
    </div>
  );

  return (
    <main className="shell">
      <header className="topbar"><Wordmark /><Link href="/dates" className="small">My dates</Link></header>
      <div className="stack" style={{ gap: 20 }}>
        {body}
        {error && <div className="error" role="alert">{error}</div>}
        {!saved && !rec.chosen && <SaveDate token={rec.plannerToken} />}
      </div>
    </main>
  );
}

function SaveDate({ token }: { token: string }) {
  return (
    <div className="card stack">
      <div className="stack-sm">
        <h3>Save this date</h3>
        <p className="muted small">Right now this page&apos;s link is your only way back. Enter your email to save the date to My dates, where you can open it on any device. We&apos;ll also email you when your date responds. No password needed.</p>
      </div>
      <SignInForm claim={[token]} button="Save this date" />
    </div>
  );
}

function Making() {
  return (
    <div className="card loading-card" role="status">
      <SurfingPlottie />
      <p><b>Making three plans</b></p>
      <p className="muted">This usually takes about a minute.</p>
    </div>
  );
}

function Outcome({ rec, status }: { rec: DateRecord; status: PartnerStatus }) {
  const them = rec.setup.partnerName;
  if (status === "answered") return <div className="card lime"><b>{them} answered.</b> <span className="muted">Plans use both sets of answers. The more cautious setting wins on each scale.</span></div>;
  if (status === "trusts") return (
    <div className="card lime stack-sm">
      <p><b>{them} chose no input.</b> They checked &ldquo;I understand that since I gave no input, I can&apos;t complain about the plan.&rdquo;</p>
      {rec.partner.hardLimits && <p className="small">Their hard limits, always followed: <b>{rec.partner.hardLimits}</b></p>}
    </div>
  );
  if (status === "expired") return (
    <div className="card stack-sm">
      <h2>{them} didn&apos;t respond in time</h2>
      <p className="muted">The deadline passed at {when(rec.deadline!)}. You can give them 24 more hours, or make plans with your answers now.</p>
    </div>
  );
  return null;
}

function Waiting({ rec, partnerUrl, busy, onSkip }: { rec: DateRecord; partnerUrl: string; busy: boolean; onSkip: () => void }) {
  const them = rec.setup.partnerName;
  const { copied, copy } = useCopy();
  const [message, setMessage] = useState(rec.setup.message);
  const [hours, setHours] = useState(rec.setup.deadlineHours);
  const [deadline, setDeadline] = useState(rec.deadline!);
  const [saved, setSaved] = useState({ message: rec.setup.message, hours: rec.setup.deadlineHours });
  const [saveError, setSaveError] = useState("");
  const text = `${message.trim() ? message.trim() + "\n\n" : ""}Add your preferences for our date here (about 2 minutes, no account needed): ${partnerUrl}`;

  // The partner link shows the saved message and deadline, so save before anything is sent.
  const savedRef = useRef(saved);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const save = (next = { message, hours }) => {
    // Saves run one at a time, so a blur and a chip tap can't land out of order.
    queue.current = queue.current.then(async () => {
      if (next.message === savedRef.current.message && next.hours === savedRef.current.hours) return true;
      const r = await fetch(`/api/dates/${rec.plannerToken}/invite`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: next.message, deadlineHours: next.hours }) }).catch(() => null);
      if (!r || !r.ok) { setSaveError("Couldn't save the message and deadline. Try again."); return false; }
      const data = await r.json();
      setDeadline(data.deadline);
      savedRef.current = next;
      setSaved(next);
      setSaveError("");
      return true;
    });
    return queue.current;
  };
  const share = async () => {
    if (!(await save())) return;
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* cancelled */ } }
    else copy("text", text);
  };
  const textThem = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (await save()) window.location.href = smsHref(text);
  };
  if (busy) return <Making />;
  return (
    <>
      <PlottieHero scene="mailbox" />
      <h1>Send {them} the link</h1>
      <p className="lede">{them} answers a few questions, about 2 minutes. No account needed.</p>

      <label className="field">Message <span className="hint">Optional. Shown at the top of their link.</span>
        <textarea value={message} maxLength={500} placeholder="Want to go out this week? Tell me what you're in the mood for." onChange={(e) => setMessage(e.target.value)} onBlur={() => save()} />
      </label>
      <fieldset>
        <legend>Response deadline</legend>
        <div className="chips">
          {DEADLINES.map((d) => (
            <button key={d.value} type="button" className="chip" aria-pressed={hours === d.value} onClick={() => { setHours(d.value); save({ message, hours: d.value }); }}>{d.label}</button>
          ))}
        </div>
        <p className="small muted" style={{ margin: 0 }}>Due {when(deadline)}. If {them} doesn&apos;t respond in time, plans use your answers.</p>
      </fieldset>

      <div className="stack-sm">
        <div className="sms">{text}</div>
        {saveError && <div className="error" role="alert">{saveError}</div>}
        <div className="row">
          <a className="btn" href={smsHref(text)} onClick={textThem}>Text {them}</a>
          <button className="btn secondary" onClick={share}>{copied === "text" ? "Copied" : "Share or copy"}</button>
        </div>
        <button className="btn link" onClick={async () => { if (await save()) copy("link", partnerUrl); }}>{copied === "link" ? "Link copied" : "Copy link only"}</button>
      </div>

      <div className="card">
        <dl className="kv">
          <dt>Link created</dt><dd>{when(rec.createdAt)}</dd>
          <dt>Status</dt><dd>Not answered yet</dd>
        </dl>
      </div>
      <p className="muted">This page updates on its own when {them} answers.</p>

      <button className="btn secondary" onClick={onSkip}>Don&apos;t wait, make plans with my answers</button>
    </>
  );
}

type Choose = (round: number, index: number, reveal: "full" | "hints", shareCost: boolean) => void | Promise<void>;
const refKey = (r: StopRef) => `${r.round}-${r.plan}-${r.stop}`;

function Options({ rec, busy, action, onMore, onMix, onChoose, onBack }: {
  rec: DateRecord; busy: boolean; action: string;
  onBack?: () => void; // set after a plan is chosen: the planner is looking at the other options again
  onMore: (reasons: string[], text: string) => void;
  onMix: (stops: StopRef[], note: string) => Promise<boolean>;
  onChoose: Choose;
}) {
  // Rounds of three options, oldest first, and the planner's mixes, newest first.
  const optionRounds = rec.rounds.map((r, i) => ({ r, i })).filter(({ r }) => r.kind !== "mix");
  const mixes = rec.rounds.map((r, i) => ({ r, i })).filter(({ r }) => r.kind === "mix").reverse();
  const latest = optionRounds[optionRounds.length - 1];
  const earlier = optionRounds.slice(0, -1).reverse();
  const roundNo = optionRounds.length;

  const [picking, setPicking] = useState<string | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [confirmMore, setConfirmMore] = useState(false);
  const [shareCost, setShareCost] = useState(false);
  const [picks, setPicks] = useState<StopRef[]>([]);
  const [mixNote, setMixNote] = useState("");
  const them = rec.setup.partnerName;
  const wantsInput = rec.setup.wantsInput;
  const mixing = action === "mix";
  const chosen = rec.chosen;
  const canSwitch = !chosen || canPickAnother(rec);
  const mixesLeft = chosen ? 0 : MAX_MIXES - mixes.length;
  const isSaved = (round: number, index: number) => (rec.saved ?? []).some((x) => x.round === round && x.index === index);

  if (busy) return <Making />;

  const more = () => {
    if (roundNo >= 3 && !confirmMore) { setConfirmMore(true); return; }
    setConfirmMore(false);
    onMore(reasons, text);
    setReasons([]);
    setText("");
    setPicks([]);
    window.scrollTo({ top: 0 });
  };

  const picked = (ref: StopRef) => picks.some((p) => refKey(p) === refKey(ref));
  const togglePick = (ref: StopRef) => setPicks(picked(ref) ? picks.filter((p) => refKey(p) !== refKey(ref)) : [...picks, ref]);
  const makeMix = async () => {
    if (await onMix(picks, mixNote)) {
      setPicks([]);
      setMixNote("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  const optionName = (round: number, plan: number) => {
    const n = optionRounds.findIndex((o) => o.i === round);
    return n === optionRounds.length - 1 ? `Option ${plan + 1}` : `Round ${n + 1}, option ${plan + 1}`;
  };

  const chooseBox = (round: number, index: number) => {
    const key = `${round}-${index}`;
    return picking === key ? (
      <div className="stack-sm">
        <p><b>How should {them} find out?</b></p>
        {rec.setup.payer === "them" && (
          <label className="check">
            <input type="checkbox" checked={shareCost} onChange={(e) => setShareCost(e.target.checked)} />
            <span>Include cost estimate for {them}</span>
          </label>
        )}
        <button className="btn" disabled={action === "choose"} onClick={() => onChoose(round, index, "full", shareCost)}>Share the full plan</button>
        <button className="btn secondary" disabled={action === "choose"} onClick={() => onChoose(round, index, "hints", shareCost)}>Send hints only (surprise)</button>
        <button className="btn link" onClick={() => setPicking(null)}>Cancel</button>
      </div>
    ) : (
      <div className="row">
        {chosen?.round === round && chosen.index === index ? <span className="tag current">Your plan</span>
          : canSwitch && <button className="btn" onClick={() => setPicking(key)}>{chosen ? "Switch to this plan" : "Choose this plan"}</button>}
        <SaveOption token={rec.plannerToken} round={round} index={index} initial={isSaved(round, index)} />
      </div>
    );
  };

  const mixToggle = (round: number, plan: number) => (stop: number) => {
    if (mixesLeft <= 0) return null;
    const ref = { round, plan, stop };
    const on = picked(ref);
    const full = !on && picks.length >= MAX_MIX_STOPS;
    return (
      <label className={`mix-pick${on ? " on" : ""}`}>
        <input type="checkbox" checked={on} disabled={full || mixing} onChange={() => togglePick(ref)} />
        <span>{on ? "In your mix" : "Add to a mix"}</span>
      </label>
    );
  };

  const optionCards = (round: number, plans: Plan[]) => plans.map((plan, i) => (
    <PlanCard key={`${round}-${i}`} plan={plan} eyebrow={optionName(round, i)} stopFooter={mixToggle(round, i)}>
      {chooseBox(round, i)}
    </PlanCard>
  ));

  return (
    <>
      {onBack && <button className="btn link back-link" onClick={onBack}>&larr; Back to your plan</button>}
      <div className="stack-sm">
        <h1>Plan options</h1>
        {chosen ? (
          !canSwitch && <p className="muted small">Your plan has a reservation or calendar invite, so it stays. You can still save options.</p>
        ) : (
          <p className="muted">Only you can see these. Choose one to book, or pick stops from different options and Plottie will put them together into a new plan.</p>
        )}
      </div>
      {rec.demo ? (
        <div className="notice stack-sm">
          <p><b>Demo:</b> these are sample plans, so they won&apos;t match every answer. <Link href="/interest">Join the interest list</Link> for plans made for your date.</p>
        </div>
      ) : latest.r.source === "sample" && <div className="notice">These are sample plans. Real plans need an Anthropic API key on the server.</div>}

      {mixes.map(({ r, i }) => (
        <PlanCard key={i} plan={r.plans[0]} eyebrow="Your mix" lede={
          <p className="small muted">
            Made from {r.mixedFrom?.length ?? "your"} stops you picked
            {r.mixedFrom?.length ? ` (${[...new Set(r.mixedFrom.map((m) => optionName(m.round, m.plan)))].join(", ")})` : ""}.
            {r.source === "sample" ? " Times are in order but travel isn't checked." : " Plottie set the order, times and travel."}
            {r.feedbackText ? ` Your note: \u201c${r.feedbackText}\u201d` : ""}
          </p>
        }>
          {chooseBox(i, 0)}
        </PlanCard>
      ))}

      {roundNo > 1 && (
        <div className="notice">Round {roundNo}. Adjusted for: {[...latest.r.feedbackReasons, latest.r.feedbackText].filter(Boolean).join(", ") || "something different"}.</div>
      )}
      {optionCards(latest.i, latest.r.plans)}

      {earlier.map(({ r, i }) => {
        const n = optionRounds.findIndex((o) => o.i === i) + 1;
        return (
          <details key={i} className="earlier">
            <summary>Earlier options, round {n} ({r.plans.length})</summary>
            <div className="stack" style={{ marginTop: 12 }}>{optionCards(i, r.plans)}</div>
          </details>
        );
      })}

      {picks.length > 0 && (
        <div className="card stack mix-panel" id="mix">
          <div className="stack-sm">
            <h2>Your mix</h2>
            <p className="muted small">Plottie puts these stops in order on one day, sets the times and adds travel between them. If there&apos;s a long gap, she may add a short walk or viewpoint. Takes about 20 seconds.</p>
          </div>
          <ol className="mix-list">
            {picks.map((ref) => {
              const stop = rec.rounds[ref.round].plans[ref.plan].stops[ref.stop];
              return (
                <li key={refKey(ref)}>
                  <span><b>{stop.name}</b><br /><span className="small muted">{optionName(ref.round, ref.plan)} · {stop.time}</span></span>
                  <button className="btn link" disabled={mixing} onClick={() => togglePick(ref)} aria-label={`Remove ${stop.name}`}>Remove</button>
                </li>
              );
            })}
          </ol>
          {picks.length < MIN_MIX_STOPS && <p className="small muted">Pick at least {MIN_MIX_STOPS} stops.</p>}
          {picks.length >= MAX_MIX_STOPS && <p className="small muted">A mix can have up to {MAX_MIX_STOPS} stops.</p>}
          <label className="field">Anything Plottie should know? (optional)
            <input value={mixNote} maxLength={300} disabled={mixing} onChange={(e) => setMixNote(e.target.value)} placeholder="For example: dinner last, and done by 10" />
          </label>
          {mixing ? (
            <p role="status"><b>Putting your stops together&hellip;</b> <span className="muted">about 20 seconds</span></p>
          ) : (
            <button className="btn" disabled={picks.length < MIN_MIX_STOPS} onClick={makeMix}>Make a plan from these stops</button>
          )}
        </div>
      )}

      {!rec.demo && !chosen && <div className="card stack">
        <div className="stack-sm">
          <h2>None of these right?</h2>
          <p className="muted small">Tell us what&apos;s off and we&apos;ll make three new options. You can still choose or mix the ones above.</p>
        </div>
        <div className="chips">
          {FEEDBACK_REASONS.map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={reasons.includes(r)} onClick={() => setReasons(reasons.includes(r) ? reasons.filter((x) => x !== r) : [...reasons, r])}>{r}</button>
          ))}
        </div>
        <label className="field">Or in your own words
          <textarea value={text} maxLength={400} onChange={(e) => setText(e.target.value)} placeholder="For example: somewhere with live music, and done by 9" />
        </label>
        {confirmMore ? (
          <div className="stack-sm">
            <p>You&apos;ve seen {roundNo * 3} options. Keep going, or start over with new answers?</p>
            <div className="row">
              <Link className="btn secondary" href="/plan/new">Start over</Link>
              <button className="btn" onClick={more}>Keep going</button>
            </div>
          </div>
        ) : (
          <button className="btn secondary" onClick={more}>Show three new options</button>
        )}
        {wantsInput && <p className="muted small">{them} never sees the options you pass on.</p>}
      </div>}

      {picks.length > 0 && <div style={{ height: 64 }} aria-hidden />}
      {picks.length > 0 && (
        <div className="mix-bar" role="region" aria-label="Your mix">
          <span><b>{picks.length} {picks.length === 1 ? "stop" : "stops"}</b> in your mix</span>
          <button className="btn small" onClick={() => document.getElementById("mix")?.scrollIntoView({ behavior: "smooth", block: "center" })}>Review mix</button>
        </div>
      )}
    </>
  );
}

function Confirmed({ rec, partnerUrl, icsUrl, saved, canCall, onOptions }: { rec: DateRecord; partnerUrl: string; icsUrl: string; saved: boolean; canCall: boolean; onOptions: () => void }) {
  const { copied, copy } = useCopy();
  const original = rec.rounds[rec.chosen!.round].plans[rec.chosen!.index];
  const plan = planWithBookings(original, rec.bookings, rec.tickets); // booked times swapped in
  const layer = (rec.bookings ?? []).some(isOutside) ? ` ${LAYER_TIP}` : "";
  const them = rec.setup.partnerName;
  const day = formatDay(plan.date);
  const outfit = OUTFITS.find((o) => o.value === rec.planner.outfit)?.label ?? "Come as you are";
  const partnerText = rec.chosen!.reveal === "full"
    ? `It's booked: ${day}, starting at ${plan.startTime}. ${plan.title}.${layer} Full plan: ${partnerUrl}`
    : `Keep ${day} free from ${plan.startTime} to about ${plan.endTime}. Dress code: ${outfit.toLowerCase()}. The rest is a surprise.${layer} Details: ${partnerUrl}`;
  const sitterText = `Hi${rec.setup.sitterNote ? ` ${rec.setup.sitterNote}` : ""}, are you free ${day} from about ${plan.startTime} until ${plan.endTime}? Thanks! ${rec.setup.plannerName}`;
  const waiting = (rec.bookings ?? []).some(isActive);
  // What the planner last sent their date (this device only), so we can offer an update when the time or patio changes.
  const toldKey = `told-${rec.plannerToken}`;
  const [told, setTold] = useState<{ text: string; start: string; layer: boolean } | null>(null);
  useEffect(() => { try { setTold(JSON.parse(localStorage.getItem(toldKey) ?? "null")); } catch { /* ignore */ } }, [toldKey]);
  const markTold = () => {
    const v = { text: partnerText, start: plan.startTime, layer: !!layer };
    localStorage.setItem(toldKey, JSON.stringify(v));
    setTimeout(() => setTold(v), 1500);
  };
  const update = told
    ? [told.start !== plan.startTime ? `Small change: we're now starting at ${plan.startTime} on ${day}.` : "", !told.layer && layer ? LAYER_TIP : ""].filter(Boolean).join(" ")
    : "";
  // Ticket stops first: a sold-out show can change the whole date.
  const bookable = original.stops.map((s, i) => ({ s, i })).filter(({ s }) => bookingLink(s, original.date) || s.booking === "reserve_table")
    .sort((a, b) => Number(b.s.booking === "buy_tickets") - Number(a.s.booking === "buy_tickets"));

  return (
    <>
      <PlottieHero scene="fireworks" badge="heart" />
      <div className="card dark stack-sm">
        <div className="eyebrow">Plan chosen</div>
        <h2 style={{ fontSize: 22 }}>{plan.title}</h2>
        <p className="dark-meta"><span className="nowrap">{day}</span> · <span className="nowrap">{plan.startTime}–{plan.endTime}</span>{plan.totalEstimate && <> · <span className="nowrap">{plan.totalEstimate}</span></>}</p>
        <div className="dark-links">
          {!waiting && <a href="#calendar">Add to calendar</a>}
          {rec.rounds.length > 0 && (rec.rounds.length > 1 || rec.rounds[0].plans.length > 1) && <button type="button" onClick={onOptions}>Other options</button>}
          <a href={`/p/${rec.plannerToken}/print`} target="_blank" rel="noopener">Print</a>
        </div>
      </div>

      <div className="stack-sm">
        <h3>Reservations</h3>
        {bookable.length ? (
          <div className="card stack-sm">
            {bookable.map(({ i }, n) => <ReservationRow key={i} rec={rec} plan={original} stopIndex={i} canCall={canCall} last={n === bookable.length - 1} />)}
          </div>
        ) : <p className="muted">Nothing to book ahead.</p>}
      </div>

      {/* Calendar and telling your date wait until Plottie's call settles the time. */}
      {waiting ? <p className="muted small">After Plottie&apos;s call: add to your calendar and tell {them}.</p> : <>
      <div className="stack-sm" id="calendar" style={{ scrollMarginTop: 16 }}>
        <h3>Add to your calendar</h3>
        <CalendarInvite rec={rec} plan={plan} icsUrl={icsUrl} />
      </div>

      <div className="stack-sm">
        <h3>Tell {them}</h3>
        <p className="muted small">{rec.chosen!.reveal === "full" ? `${them}'s link now shows the full plan.` : `${them}'s link now shows only the time and dress code.`}</p>
        {told && told.text !== partnerText && update ? (
          <>
            <p className="small"><b>Things changed.</b> Send {them} this update:</p>
            <div className="sms">{update}</div>
            <div className="row">
              <a className="btn" href={smsHref(update)} onClick={() => markTold()}>Text {them}</a>
              <button className="btn secondary" onClick={() => { copy("u", update); markTold(); }}>{copied === "u" ? "Copied" : "Copy"}</button>
            </div>
          </>
        ) : (
          <>
            <div className="sms">{partnerText}</div>
            <div className="row">
              <a className="btn" href={smsHref(partnerText)} onClick={() => markTold()}>Text {them}</a>
              <button className="btn secondary" onClick={() => { copy("p", partnerText); markTold(); }}>{copied === "p" ? "Copied" : "Copy"}</button>
            </div>
          </>
        )}
      </div>
      </>}

      {rec.setup.sitter && (
        <div className="stack-sm">
          <h3>Ask your sitter</h3>
          <div className="sms">{sitterText}</div>
          <div className="row">
            <a className="btn" href={smsHref(sitterText)}>Text sitter</a>
            <button className="btn secondary" onClick={() => copy("s", sitterText)}>{copied === "s" ? "Copied" : "Copy"}</button>
          </div>
        </div>
      )}

      <PlanCard plan={plan} />
      {!saved && <SaveDate token={rec.plannerToken} />}

      <div className="card lime stack closing">
        <div className="stack-sm">
          <h2>Enjoy your date with {them}!</h2>
          <p className="muted small">Open this page on the day for times, directions and play prompts.</p>
        </div>
        {rec.demo ? (
          <div className="stack-sm">
            <p className="small">That was the demo, with sample plans. Join the interest list to get plans made for your real date.</p>
            <Link className="btn" href="/interest">Join the interest list</Link>
            <Link className="btn secondary" href="/feedback?r=planner">Send feedback</Link>
          </div>
        ) : (
          <>
            <div className="stack-sm">
              <Link className="btn" href="/plan/new">Plan another date</Link>
              <Link className="btn secondary" href="/dates">See my dates</Link>
              <ReuseDate token={rec.plannerToken} round={rec.chosen!.round} index={rec.chosen!.index} partnerName={them} />
            </div>
            <p className="small">After your date, <Link href={`/feedback?r=planner&d=${encodeURIComponent(rec.plannerToken)}`}>tell us how it went</Link>.</p>
          </>
        )}
      </div>
    </>
  );
}

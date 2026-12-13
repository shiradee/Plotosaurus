"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DateRecord, PartnerStatus } from "@/lib/types";
import { DEADLINES, FEEDBACK_REASONS, OUTFITS, formatDay } from "@/lib/options";
import { bookingLink, googleCalendarLink } from "@/lib/links";
import { PlottieHero, Wordmark } from "./Brand";
import { PlanCard } from "./PlanCard";
import SignInForm from "./SignInForm";
import SurfingPlottie from "./SurfingPlottie";
import { rememberDate } from "@/lib/device";
import { ReservationRow } from "./BookingCall";
import { LAYER_TIP, isActive, isOutside, planWithBookings } from "@/lib/booking-shared";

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
    } catch (e) {
      setError((e as Error).message);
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
  if (rec.chosen) body = <Confirmed rec={rec} partnerUrl={partnerUrl} icsUrl={icsUrl} saved={saved} canCall={canCall} />;
  else if (rec.rounds.length) body = <>{status !== "expired" && <Outcome rec={rec} status={status} />}<Options rec={rec} busy={busy} saving={action === "choose"} onMore={(reasons, text) => post("plans", { reasons, text })} onChoose={(round, index, reveal, shareCost) => post("choose", { round, index, reveal, shareCost })} /></>;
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
  const save = async (next = { message, hours }) => {
    if (next.message === saved.message && next.hours === saved.hours) return true;
    const r = await fetch(`/api/dates/${rec.plannerToken}/invite`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: next.message, deadlineHours: next.hours }) }).catch(() => null);
    if (!r || !r.ok) { setSaveError("Couldn't save the message and deadline. Try again."); return false; }
    const data = await r.json();
    setDeadline(data.deadline);
    setSaved(next);
    setSaveError("");
    return true;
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

function Options({ rec, busy, saving, onMore, onChoose }: {
  rec: DateRecord; busy: boolean; saving: boolean;
  onMore: (reasons: string[], text: string) => void;
  onChoose: (round: number, index: number, reveal: "full" | "hints", shareCost: boolean) => void;
}) {
  const roundIdx = rec.rounds.length - 1;
  const round = rec.rounds[roundIdx];
  const [picking, setPicking] = useState<number | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [confirmMore, setConfirmMore] = useState(false);
  const [shareCost, setShareCost] = useState(false);
  const them = rec.setup.partnerName;
  const wantsInput = rec.setup.wantsInput;

  if (busy) return <Making />;

  const more = () => {
    if (rec.rounds.length >= 3 && !confirmMore) { setConfirmMore(true); return; }
    setConfirmMore(false);
    onMore(reasons, text);
    setReasons([]);
    setText("");
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <div className="stack-sm">
        <h1>Plan options</h1>
        <p className="muted">Only you can see these. Choose one to book.</p>
      </div>
      {rec.demo ? (
        <div className="notice stack-sm">
          <p><b>Demo:</b> these are sample plans, so they won&apos;t match every answer. <Link href="/interest">Join the interest list</Link> for plans made for your date.</p>
        </div>
      ) : round.source === "sample" && <div className="notice">These are sample plans. Real plans need an Anthropic API key on the server.</div>}
      {roundIdx > 0 && (
        <div className="notice">Round {roundIdx + 1}. Adjusted for: {[...round.feedbackReasons, round.feedbackText].filter(Boolean).join(", ") || "something different"}.</div>
      )}

      {round.plans.map((plan, i) => (
        <PlanCard key={i} plan={plan}>
          {picking === i ? (
            <div className="stack-sm">
              <p><b>How should {them} find out?</b></p>
              {rec.setup.payer === "them" && (
                <label className="check">
                  <input type="checkbox" checked={shareCost} onChange={(e) => setShareCost(e.target.checked)} />
                  <span>Include cost estimate for {them}</span>
                </label>
              )}
              <button className="btn" disabled={saving} onClick={() => onChoose(roundIdx, i, "full", shareCost)}>Share the full plan</button>
              <button className="btn secondary" disabled={saving} onClick={() => onChoose(roundIdx, i, "hints", shareCost)}>Send hints only (surprise)</button>
              <button className="btn link" onClick={() => setPicking(null)}>Cancel</button>
            </div>
          ) : (
            <button className="btn" onClick={() => setPicking(i)}>Choose this plan</button>
          )}
        </PlanCard>
      ))}

      {!rec.demo && <div className="card stack">
        <div className="stack-sm">
          <h2>None of these right?</h2>
          <p className="muted small">Tell us what&apos;s off and we&apos;ll make three new options.</p>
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
            <p>You&apos;ve seen {rec.rounds.length * 3} options. Keep going, or start over with new answers?</p>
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
    </>
  );
}

function Confirmed({ rec, partnerUrl, icsUrl, saved, canCall }: { rec: DateRecord; partnerUrl: string; icsUrl: string; saved: boolean; canCall: boolean }) {
  const { copied, copy } = useCopy();
  const original = rec.rounds[rec.chosen!.round].plans[rec.chosen!.index];
  const plan = planWithBookings(original, rec.bookings); // booked times swapped in
  const layer = (rec.bookings ?? []).some(isOutside) ? ` ${LAYER_TIP}` : "";
  const them = rec.setup.partnerName;
  const day = formatDay(plan.date);
  const outfit = OUTFITS.find((o) => o.value === rec.planner.outfit)?.label ?? "Come as you are";
  const partnerText = rec.chosen!.reveal === "full"
    ? `It's booked: ${day}, starting at ${plan.startTime}. ${plan.title}.${layer} Full plan: ${partnerUrl}`
    : `Keep ${day} free from ${plan.startTime} to about ${plan.endTime}. Dress code: ${outfit.toLowerCase()}. The rest is a surprise.${layer} Details: ${partnerUrl}`;
  const sitterText = `Hi${rec.setup.sitterNote ? ` ${rec.setup.sitterNote}` : ""}, are you free ${day} from about ${plan.startTime} until ${plan.endTime}? Thanks! ${rec.setup.plannerName}`;
  const bookable = original.stops.map((s, i) => ({ s, i })).filter(({ s }) => bookingLink(s, original.date) || s.booking === "reserve_table");

  return (
    <>
      <PlottieHero scene="fireworks" badge="heart" />
      <div className="card dark stack-sm">
        <div className="eyebrow">Plan chosen</div>
        <h2 style={{ fontSize: 22 }}>{plan.title}</h2>
        <p style={{ opacity: 0.85, fontSize: 14 }}>{day} · {plan.startTime}–{plan.endTime} · {plan.totalEstimate}</p>
      </div>

      <div className="stack-sm">
        <h3>Reservations</h3>
        {bookable.length ? (
          <div className="card stack-sm">
            {bookable.map(({ i }, n) => <ReservationRow key={i} rec={rec} plan={original} stopIndex={i} canCall={canCall} last={n === bookable.length - 1} />)}
          </div>
        ) : <p className="muted">Nothing to book ahead.</p>}
      </div>

      <div className="stack-sm">
        <h3>Add to your calendar</h3>
        <div className="row">
          <a className="btn secondary" href={googleCalendarLink(plan)} target="_blank" rel="noopener noreferrer">Google Calendar</a>
          <a className="btn secondary" href={icsUrl}>Apple or Outlook</a>
        </div>
      </div>

      <div className="stack-sm">
        <h3>Tell {them}</h3>
        <p className="muted small">{rec.chosen!.reveal === "full" ? `${them}'s link now shows the full plan.` : `${them}'s link now shows only the time and dress code.`}</p>
        <div className="sms">{partnerText}</div>
        <div className="row">
          <a className="btn" href={smsHref(partnerText)}>Text {them}</a>
          <button className="btn secondary" onClick={() => copy("p", partnerText)}>{copied === "p" ? "Copied" : "Copy"}</button>
        </div>
      </div>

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

      <div className="card lime stack" style={{ textAlign: "center", padding: "24px 16px" }}>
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
            </div>
            <p className="small">After your date, <Link href={`/feedback?r=planner&d=${encodeURIComponent(rec.plannerToken)}`}>tell us how it went</Link>.</p>
          </>
        )}
      </div>
    </>
  );
}

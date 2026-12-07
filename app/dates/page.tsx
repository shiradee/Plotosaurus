import Link from "next/link";
import { Wordmark } from "@/components/Brand";
import DeviceDates from "@/components/DeviceDates";
import SignInForm from "@/components/SignInForm";
import SignOutButton from "@/components/SignOutButton";
import PhoneLink from "@/components/PhoneLink";
import { phoneForEmail, showPhone } from "@/lib/phone";
import { currentEmail, getUserDates } from "@/lib/auth";
import { findByToken } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";
import { formatDay } from "@/lib/options";
import type { DateRecord } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "My dates · Plotosaurus", robots: { index: false } };

function statusText(rec: DateRecord) {
  if (rec.chosen) {
    const plan = rec.rounds[rec.chosen.round]?.plans[rec.chosen.index];
    return plan ? `Planned for ${formatDay(plan.date)}` : "Planned";
  }
  if (rec.rounds.length) return "Plans ready to choose from";
  const s = effectiveStatus(rec);
  if (s === "waiting") return `Waiting for ${rec.setup.partnerName} to respond`;
  if (s === "expired") return `${rec.setup.partnerName} didn't respond in time`;
  return "Ready to make plans";
}

export default async function MyDates() {
  const email = await currentEmail();
  const list = email ? await getUserDates(email) : [];
  const phone = email ? await phoneForEmail(email) : null;
  const recs = (await Promise.all(list.map((d) => findByToken(d.token, "planner").catch(() => null)))).filter((r): r is DateRecord => !!r);

  return (
    <main className="shell">
      <header className="topbar"><Wordmark />{email && <SignOutButton />}</header>
      <div className="stack" style={{ gap: 24 }}>
        <div className="stack-sm">
          <h1>My dates</h1>
          {email && <p className="muted">Signed in as {email}</p>}
        </div>
        <Link href="/plan/new" className="btn">Plan a new date</Link>

        {email ? (
          recs.length ? (
            <div className="choices">
              {recs.map((r) => (
                <Link key={r.plannerToken} href={`/p/${r.plannerToken}`} className="choice" style={{ textDecoration: "none" }}>
                  <span><b>Date with {r.setup.partnerName}</b><span>{statusText(r)}</span></span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted">You haven&apos;t planned any dates yet.</p>
          )
        ) : (
          <div className="card stack">
            <div className="stack-sm">
              <h2>Sign in to see your dates on any device</h2>
              <p className="muted small">We&apos;ll email you a sign-in link. No password needed.</p>
            </div>
            <SignInForm />
          </div>
        )}

        {email && <PhoneLink initial={phone ? showPhone(phone) : null} plottieNumber={process.env.PLOTTIE_PHONE || undefined} />}

        <DeviceDates exclude={recs.map((r) => r.plannerToken)} heading={email ? "Also on this device" : "On this device"} />
        <p className="muted small"><Link href="/feedback?r=planner">Send feedback</Link></p>
      </div>
    </main>
  );
}

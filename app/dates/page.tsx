import Link from "next/link";
import { Wordmark } from "@/components/Brand";
import DeviceDates from "@/components/DeviceDates";
import SignInForm from "@/components/SignInForm";
import SignOutButton from "@/components/SignOutButton";
import TabBar from "@/components/TabBar";
import FavoriteButton from "@/components/FavoriteButton";
import PhoneLink from "@/components/PhoneLink";
import { phoneForEmail, showPhone } from "@/lib/phone";
import { currentEmail, getUserDates } from "@/lib/auth";
import { findByToken } from "@/lib/store";
import { effectiveStatus } from "@/lib/merge";
import { formatDay } from "@/lib/options";
import { CopyToDay } from "@/components/PlanActions";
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

export default async function MyDates({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const favOnly = (await searchParams).show === "favorites";
  const email = await currentEmail();
  const list = email ? await getUserDates(email) : [];
  const phone = email ? await phoneForEmail(email) : null;
  const recs = (await Promise.all(list.map((d) => findByToken(d.token, "planner").catch(() => null)))).filter((r): r is DateRecord => !!r);
  const shown = favOnly ? recs.filter((r) => r.favorite) : recs;
  const savedPlans = recs.flatMap((r) => (r.saved ?? []).map((x) => ({ r, ...x, plan: r.rounds[x.round]?.plans[x.index] }))).filter((x) => x.plan);

  return (
    <main className="shell has-tabs">
      <header className="topbar"><Wordmark />{email && <SignOutButton />}</header>
      <div className="stack" style={{ gap: 24 }}>
        <div className="stack-sm">
          <h1>My dates</h1>
          {email && <p className="muted">Signed in as {email}</p>}
        </div>

        {email ? (
          <div className="stack-sm">
            {recs.length > 0 && (
              <div className="filter" role="group" aria-label="Show">
                <Link href="/dates" aria-current={!favOnly}>All</Link>
                <Link href="/dates?show=favorites" aria-current={favOnly}>Favorites</Link>
              </div>
            )}
            {shown.length ? (
              <div className="choices">
                {shown.map((r) => {
                  const chosen = r.chosen ? r.rounds[r.chosen.round]?.plans[r.chosen.index] : undefined;
                  const label = chosen ? chosen.title : `Date with ${r.setup.partnerName}`;
                  return (
                    <div key={r.plannerToken} className="date-row">
                      <div className="choice" style={{ display: "grid", gap: 4 }}>
                        <Link href={`/p/${r.plannerToken}`} style={{ textDecoration: "none", color: "inherit" }}>
                          <span><b>{label}</b><span>{chosen ? `With ${r.setup.partnerName}. ` : ""}{statusText(r)}</span></span>
                        </Link>
                        {chosen && (
                          <div className="row-links">
                            <CopyToDay token={r.plannerToken} round={r.chosen!.round} index={r.chosen!.index} className="btn link small-link" />
                            <Link href={`/plan/new?again=${r.plannerToken}`} className="small" style={{ fontWeight: 600 }}>Plan this again</Link>
                          </div>
                        )}
                      </div>
                      <FavoriteButton token={r.plannerToken} initial={!!r.favorite} label={label} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted">{favOnly ? "No favorites yet. Tap the star next to a date to save it here." : "You haven\u2019t planned any dates yet."}</p>
            )}
            {recs.length > 0 && !favOnly && <p className="muted small">Star a date to find it again. &ldquo;Copy to a new day&rdquo; keeps the same plan. &ldquo;Plan this again&rdquo; makes new plans from the same answers.</p>}
          </div>
        ) : (
          <div className="card stack">
            <div className="stack-sm">
              <h2>Sign in to see your dates on any device</h2>
              <p className="muted small">We&apos;ll email you a sign-in link. No password needed. Signing in also lets you save favorites.</p>
            </div>
            <SignInForm />
          </div>
        )}

        {email && savedPlans.length > 0 && !favOnly && (
          <section className="stack-sm">
            <h2>Saved plans</h2>
            <div className="choices">
              {savedPlans.map(({ r, round, index, plan }) => (
                <div key={`${r.plannerToken}-${round}-${index}`} className="choice" style={{ display: "grid", gap: 4 }}>
                  <span><b>{plan!.title}</b><span>From your date with {r.setup.partnerName}. {plan!.totalEstimate}</span></span>
                  <div className="row-links">
                    <CopyToDay token={r.plannerToken} round={round} index={index} className="btn link small-link" />
                    <Link href={`/p/${r.plannerToken}`} className="small" style={{ fontWeight: 600 }}>Open date</Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <DeviceDates exclude={recs.map((r) => r.plannerToken)} heading={email ? "Also on this device" : "On this device"} />
        <p className="muted small"><Link href="/feedback?r=planner">Send feedback</Link></p>
      </div>
      <TabBar active="mine" />
    </main>
  );
}

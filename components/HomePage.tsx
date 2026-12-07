import Link from "next/link";
import { Wordmark } from "@/components/Brand";
import TrackVisit from "@/components/TrackVisit";
import TabBar from "@/components/TabBar";
import KeepHandy from "@/components/KeepHandy";

export default function HomePage({ demo = false }: { demo?: boolean }) {
  const start = demo ? "/plan/new?demo=1" : "/plan/new";
  const phone = demo ? "" : (process.env.PLOTTIE_PHONE ?? "").trim();
  const tel = phone.replace(/[^\d+]/g, "");
  return (
    <main className="shell has-tabs">
      <TrackVisit page={demo ? "demo" : "home"} />
      <header className="topbar"><Wordmark href={null} /></header>
      <div className="stack" style={{ gap: 24 }}>
        <div className="scene" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="scene-bg" src="/scenes/beach.svg" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="scene-plottie" src="/plottie.svg" alt="" width={110} height={132} />
          <span className="scene-heart">♥</span>
        </div>
        <div className="stack-sm">
          <h1>Plan a date in San Diego</h1>
          <p className="lede">Get three plans with real places and booking links.</p>
        </div>

        <div className="stack-sm">
          <h2>How do you want to plan?</h2>
          <div className="choices">
            <Link href={start} className="choice" style={{ textDecoration: "none" }}>
              <span>
                <b>Step by step</b>
                <span>Answer a few questions. Your date can add their own preferences.</span>
              </span>
            </Link>
            {tel && (
              <a href={`tel:${tel}`} className="choice" style={{ textDecoration: "none" }}>
                <span>
                  <b>Call Plottie: {phone}</b>
                  <span>Talk it through on the phone in about 5 minutes. Works best when you know when the date is. Plottie is an AI.</span>
                </span>
              </a>
            )}
            <div className="choice" aria-disabled="true" style={{ opacity: 0.55 }}>
              <span>
                <b>Friends &amp; family plans</b>
                <span>Coming soon</span>
              </span>
            </div>
          </div>
        </div>

        <KeepHandy plottiePhone={tel ? phone : undefined} />

        <section className="stack-sm">
          <h3>How it works</h3>
          <ol className="steps">
            <li>Answer a few questions about the date.</li>
            <li>Optionally send your date a link for their preferences.</li>
            <li>Pick one of three plans, then book and add it to your calendar.</li>
          </ol>
        </section>
        <p className="muted small">Free. San Diego County, plus day trips to Orange County and LA.{!demo && <> In private testing: no invite code? <Link href="/demo">Try the demo</Link> or <Link href="/waitlist">join the waitlist</Link>.</>}</p>
        <footer className="muted small" style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}>plotosaur.us by Shira Kates · © 2026 · <Link href="/feedback">Send feedback</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/sms-terms">Text terms</Link></footer>
      </div>
      <TabBar active="plan" planHref={demo ? "/demo" : "/"} />
    </main>
  );
}

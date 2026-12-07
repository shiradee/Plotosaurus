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
        <div className="scene" aria-hidden="true" style={{ height: 160 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="scene-bg" src="/scenes/beach.svg" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="scene-plottie" src="/plottie.svg" alt="" width={88} height={106} style={{ width: 88 }} />
          <span className="scene-heart">♥</span>
        </div>
        <div className="stack-sm" style={{ textAlign: "center" }}>
          <h1>Plan a date in San Diego</h1>
          <p className="lede">Pick how you want to plan. Each way gives you 3 plans with real places and booking links.</p>
        </div>

        <div className="stack-sm">
          <div className="ways">
            <Link href={start} className="way primary">
              <span className="way-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></svg>
              </span>
              <span className="way-text">
                <b>Step by step</b>
                <span>Answer a few questions. Best if your date will add their own preferences.</span>
              </span>
            </Link>
            {tel && (
              <a href={`tel:${tel}`} className="way">
                <span className="way-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>
                </span>
                <span className="way-text">
                  <b>Call Plottie</b>
                  <span>{phone}. Talk it through on the phone in about 5 minutes.</span>
                </span>
              </a>
            )}
          </div>
          {tel && <p className="muted small" style={{ textAlign: "center", margin: 0 }}>Plottie is an AI. Calling works best when you know when the date is.</p>}
        </div>

        <section className="stack-sm">
          <h3>How it works</h3>
          <ol className="steps">
            <li>Answer a few questions about the date.</li>
            <li>Optionally send your date a link for their preferences.</li>
            <li>Pick one of three plans, then book and add it to your calendar.</li>
          </ol>
        </section>

        <KeepHandy plottiePhone={tel ? phone : undefined} />

        <p className="muted small">Free. San Diego County, plus day trips to Orange County and LA.{!demo && <> In private testing: no invite code? <Link href="/demo">Try the demo</Link> or <Link href="/waitlist">join the waitlist</Link>.</>}</p>
        <footer className="muted small" style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}>plotosaur.us by Shira Kates · © 2026 · <Link href="/feedback">Send feedback</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/sms-terms">Text terms</Link></footer>
      </div>
      <TabBar active="plan" planHref={demo ? "/demo" : "/"} />
    </main>
  );
}

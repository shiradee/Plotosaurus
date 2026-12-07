import Link from "next/link";
import { Wordmark } from "@/components/Brand";
import TrackVisit from "@/components/TrackVisit";

export default function HomePage({ demo = false }: { demo?: boolean }) {
  const start = demo ? "/plan/new?demo=1" : "/plan/new";
  return (
    <main className="shell">
      <TrackVisit page={demo ? "demo" : "home"} />
      <header className="topbar"><Wordmark href={null} /><Link href="/dates" className="small">My dates</Link></header>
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

        <div className="choices">
          <Link href={start} className="choice" style={{ textDecoration: "none" }}>
            <span>
              <b><span aria-hidden="true" style={{ display: "inline", marginRight: 6 }}>❤️</span>Romance</b>
              <span>You plan. Your date can add preferences.</span>
            </span>
          </Link>
          <div className="choice" aria-disabled="true" style={{ opacity: 0.55 }}>
            <span>
              <b><span aria-hidden="true" style={{ display: "inline", marginRight: 6 }}>🧑‍🤝‍🧑</span>Friends &amp; family</b>
              <span>Coming soon</span>
            </span>
          </div>
        </div>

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
    </main>
  );
}

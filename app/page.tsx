import Link from "next/link";
import { Wordmark } from "@/components/Brand";

export default function Home() {
  return (
    <main className="shell">
      <header className="topbar"><Wordmark href={null} /><Link href="/dates" className="small">My dates</Link></header>
      <div className="stack" style={{ gap: 24 }}>
        <div className="hero mint" aria-hidden="true" style={{ padding: "28px 0 14px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/plottie.svg" alt="" width={130} height={156} style={{ width: 130 }} />
        </div>
        <div className="stack-sm">
          <h1>Plan a date in San Diego</h1>
          <p className="lede">
            Answer a few questions, optionally send your date a link to add their preferences, and get three plans with real places,
            booking links and a calendar invite.
          </p>
        </div>

        <div className="choices">
          <Link href="/plan/new" className="choice" style={{ textDecoration: "none" }}>
            <span>
              <b><span aria-hidden="true" style={{ display: "inline" }}>❤️ </span>Romance</b>
              <span>You plan the date. Your date can add preferences from a link, no account needed.</span>
            </span>
          </Link>
          <div className="choice" aria-disabled="true" style={{ opacity: 0.55 }}>
            <span>
              <b><span aria-hidden="true" style={{ display: "inline" }}>🧑‍🤝‍🧑 </span>Friends &amp; family</b>
              <span>Plan an outing together and vote. Coming soon.</span>
            </span>
          </div>
        </div>

        <div className="card stack-sm">
          <h3>How it works</h3>
          <ol className="muted" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
            <li>Tell us about the date: who, when, where, and your budget.</li>
            <li>Send your date a link with a response deadline, or skip it.</li>
            <li>Get three plans. Not right? Say what&apos;s off and get three more.</li>
            <li>Pick one, book each stop on the provider&apos;s site, and add it to your calendar.</li>
          </ol>
        </div>
        <p className="muted small">Free. Covers San Diego County, with same-day trips to Orange County and LA.</p>
      </div>
    </main>
  );
}

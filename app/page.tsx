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
          <p className="lede">Get three plans with real places and booking links.</p>
        </div>

        <div className="choices">
          <Link href="/plan/new" className="choice" style={{ textDecoration: "none" }}>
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
        <p className="muted small">Free. San Diego County, plus day trips to Orange County and LA.</p>
      </div>
    </main>
  );
}

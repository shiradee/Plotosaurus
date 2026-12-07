import Link from "next/link";
import { Wordmark } from "@/components/Brand";

export const metadata = { title: "Privacy · Plotosaurus" };

export default function PrivacyPage() {
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <article className="stack">
        <h1>Privacy</h1>
        <p className="muted">Last updated December 6, 2026</p>

        <h2>What we collect</h2>
        <ul>
          <li>What you enter to plan a date: first names, preferences, restrictions and needs, when you&apos;re free, budget and notes.</li>
          <li>Your email address, if you sign in.</li>
          <li>If you call Plottie: your phone number, the call recording and a written transcript of the call.</li>
          <li>Feedback and interest list forms you send, including whether you opted in to user research.</li>
        </ul>

        <h2>How we use it</h2>
        <ul>
          <li>To make your date plans and show them to you and, if you choose, your date.</li>
          <li>To text or email you about your plan, only when you agree.</li>
          <li>To fix problems and improve Plotosaurus.</li>
        </ul>

        <h2>Who processes it</h2>
        <p>We use a few services to run Plotosaurus: Vercel (hosting and storage), Anthropic (Claude, which writes the plans), Retell and Twilio (phone calls and texts), Resend (email) and Google Sheets (feedback). They process data only to provide their service to us.</p>

        <h2>What we don&apos;t do</h2>
        <ul>
          <li>We don&apos;t sell or rent your information.</li>
          <li>We don&apos;t share your phone number or your consent to receive texts with anyone for their marketing.</li>
        </ul>

        <h2>Your choices</h2>
        <ul>
          <li>Reply STOP to any text to stop texts.</li>
          <li>To see or delete your information, send a request through the <Link href="/feedback">feedback form</Link>.</li>
        </ul>

        <p><Link href="/sms-terms">Text message terms</Link></p>
      </article>
    </main>
  );
}

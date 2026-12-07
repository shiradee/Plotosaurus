import Link from "next/link";
import { Wordmark } from "@/components/Brand";

export const metadata = { title: "Text message terms · Plotosaurus" };

export default function SmsTermsPage() {
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <article className="stack">
        <h1>Text message terms</h1>
        <p className="muted">Last updated December 6, 2026</p>

        <h2>Program</h2>
        <p>Plotosaurus date plan texts. When you call Plottie, the Plotosaurus planning assistant, it asks &ldquo;Can I text the plan to this number?&rdquo; If you say yes, we text your plan to the number you called from.</p>

        <h2>What you&apos;ll get</h2>
        <ul>
          <li>Your date plan: the schedule, the places, the estimated cost and a link to the full plan.</li>
          <li>Updates about that plan you ask for on a call.</li>
          <li>No marketing or promotional texts.</li>
        </ul>

        <h2>How often</h2>
        <p>Usually 1 or 2 texts per plan. Message frequency varies with how often you plan.</p>

        <h2>Cost</h2>
        <p>Plotosaurus doesn&apos;t charge for texts. Message and data rates may apply from your carrier.</p>

        <h2>Stop or get help</h2>
        <ul>
          <li>Reply <b>STOP</b> to stop all texts. You&apos;ll get one text confirming you&apos;re unsubscribed.</li>
          <li>Reply <b>HELP</b> for help, or use the <Link href="/feedback">feedback form</Link>.</li>
        </ul>

        <h2>Consent</h2>
        <p>Agreeing to texts is not required to use Plotosaurus or to buy anything. Carriers are not liable for delayed or undelivered messages.</p>

        <h2>Privacy</h2>
        <p>We don&apos;t sell or share your phone number or text consent with anyone for marketing. Read the <Link href="/privacy">privacy page</Link>.</p>
      </article>
    </main>
  );
}

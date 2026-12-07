import { Wordmark } from "@/components/Brand";
import WaitlistForm from "@/components/WaitlistForm";
import TrackVisit from "@/components/TrackVisit";

export const metadata = { title: "Join the interest list · Plotosaurus" };

export default function WaitlistPage() {
  return (
    <main className="shell">
      <TrackVisit page="waitlist" />
      <header className="topbar"><Wordmark /></header>
      <WaitlistForm />
    </main>
  );
}

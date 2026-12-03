import { Wordmark } from "@/components/Brand";
import WaitlistForm from "@/components/WaitlistForm";

export const metadata = { title: "Join the waitlist · Plotosaurus" };

export default function WaitlistPage() {
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <WaitlistForm />
    </main>
  );
}

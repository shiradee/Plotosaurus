import { Wordmark } from "@/components/Brand";
import FeedbackForm from "@/components/FeedbackForm";

export const metadata = { title: "Send feedback · Plotosaurus", robots: { index: false } };

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ d?: string; r?: string }> }) {
  const { d, r } = await searchParams;
  const role = r === "planner" || r === "partner" ? r : "visitor";
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <FeedbackForm role={role} dateRef={d} />
    </main>
  );
}

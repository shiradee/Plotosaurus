import { Wordmark } from "@/components/Brand";
import VerifySignIn from "@/components/VerifySignIn";

export const metadata = { title: "Sign in · Plotosaurus", robots: { index: false } };

export default async function Verify({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams;
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <VerifySignIn t={t} />
    </main>
  );
}

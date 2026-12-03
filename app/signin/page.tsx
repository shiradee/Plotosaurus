import { redirect } from "next/navigation";
import { Wordmark } from "@/components/Brand";
import SignInForm from "@/components/SignInForm";
import { currentEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · Plotosaurus" };

export default async function SignIn() {
  if (await currentEmail()) redirect("/dates");
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <div className="stack" style={{ gap: 20 }}>
        <h1>Sign in</h1>
        <p className="lede">Enter your email and we&apos;ll send you a sign-in link. No password needed. Dates you planned on this device are saved to your account.</p>
        <SignInForm />
        <p className="muted small">The person you invite on a date never needs to sign in.</p>
      </div>
    </main>
  );
}

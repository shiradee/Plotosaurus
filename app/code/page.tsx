import { Wordmark } from "@/components/Brand";

export const metadata = { title: "Open your plan · Plotosaurus" };

const ERRORS: Record<string, string> = {
  notfound: "That code doesn't match a plan. Check the 6 digits and try again. Codes last 14 days.",
  limit: "Too many tries today. Try again tomorrow.",
};

export default async function CodePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="shell">
      <header className="topbar"><Wordmark /></header>
      <form className="stack" action="/code/go" method="get">
        <div className="stack-sm">
          <h1>Open your plan</h1>
          <p className="muted">Enter the 6-digit code Plottie gave you on the call.</p>
        </div>
        <label className="field">Plan code
          <input type="text" name="c" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} placeholder="482 915" required autoFocus />
        </label>
        {error && ERRORS[error] && <div className="error" role="alert">{ERRORS[error]}</div>}
        <button type="submit" className="btn">Open plan</button>
      </form>
    </main>
  );
}

import Link from "next/link";

/** Bottom navigation for the two main screens: Plan a date and My dates. */
export default function TabBar({ active, planHref = "/" }: { active: "plan" | "mine"; planHref?: string }) {
  return (
    <nav className="tabbar" aria-label="Main">
      <Link href={planHref} aria-current={active === "plan" ? "page" : undefined}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>
        Plan a date
      </Link>
      <Link href="/dates" aria-current={active === "mine" ? "page" : undefined}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>
        My dates
      </Link>
    </nav>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** Star button that saves a date as a favorite. */
export default function FavoriteButton({ token, initial, label }: { token: string; initial: boolean; label: string }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function toggle() {
    const next = !on;
    setOn(next);
    setBusy(true);
    const res = await fetch(`/api/dates/${token}/favorite`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ favorite: next }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) setOn(!next);
    else router.refresh();
  }
  return (
    <button type="button" className="star" aria-pressed={on} aria-label={on ? `Remove ${label} from favorites` : `Add ${label} to favorites`} onClick={toggle} disabled={busy}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>
    </button>
  );
}

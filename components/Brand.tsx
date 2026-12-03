import Link from "next/link";

export function Wordmark({ href = "/" }: { href?: string | null }) {
  const mark = (
    <span className="wordmark">
      plotosaurus<span className="dot">.</span>
    </span>
  );
  return href ? <Link href={href} style={{ textDecoration: "none" }}>{mark}</Link> : mark;
}

/** Plottie appears only in brand moments: invitation (pin), waiting (star), confirmed (heart). */
export function PlottieHero({ tone, badge }: { tone: "lime" | "peach" | "mint"; badge: "star" | "heart" | "pin" }) {
  const b = { star: "☆", heart: "♥", pin: "📍" }[badge];
  return (
    <div className={`hero ${tone}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/plottie.svg" alt="" width={110} height={132} />
      <span className="badge" style={{ color: badge === "star" ? "#1F7A80" : "#FF8A5B" }}>{b}</span>
    </div>
  );
}

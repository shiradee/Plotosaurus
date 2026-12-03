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
export type Scene = "beach" | "garden" | "balloons" | "fireworks" | "gift" | "mailbox" | "night";

/** Plottie in front of an illustrated scene. Used only in brand moments, never on decision screens. */
export function PlottieHero({ scene, badge }: { scene: Scene; badge?: "star" | "heart" }) {
  return (
    <div className="scene" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="scene-bg" src={`/scenes/${scene}.svg`} alt="" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="scene-plottie" src="/plottie.svg" alt="" width={110} height={132} />
      {badge && <span className="scene-heart" style={badge === "star" ? { color: "#C6F36A" } : undefined}>{badge === "star" ? "★" : "♥"}</span>}
    </div>
  );
}

const HEART = "M50 90C-25 42 0 2 25 2C40 2 50 14 50 25C50 14 60 2 75 2C100 2 125 42 50 90Z";

/** Plottie surfing a wave. Shown while plans are being made. Motion stops for people who prefer reduced motion. */
export default function SurfingPlottie() {
  return (
    <div className="surf" aria-hidden="true">
      <svg className="surf-sun" viewBox="0 0 100 92">
        <path d={HEART} fill="#C2416B" />
      </svg>
      <svg className="surf-hearts" viewBox="0 0 320 120" width="320" height="120">
        <g fill="#C2416B">
          <path d={HEART} transform="translate(52 52) rotate(-12) scale(.2)" />
          <path d={HEART} transform="translate(246 28) rotate(12) scale(.18)" />
        </g>
        <g fill="#FF8FAE">
          <path d={HEART} transform="translate(82 24) rotate(8) scale(.13)" />
          <path d={HEART} transform="translate(270 66) rotate(-8) scale(.14)" />
        </g>
      </svg>
      <div className="surf-rider">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/plottie.svg" alt="" width={84} height={101} />
        <svg className="surf-board" viewBox="0 0 120 20" width="120" height="20">
          <ellipse cx="60" cy="10" rx="58" ry="7" fill="#FF8A5B" stroke="#173F47" strokeWidth="4" />
          <path d="M14 10h92" stroke="#FFE3D6" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
      <svg className="surf-waves" viewBox="0 0 800 60" preserveAspectRatio="none">
        <path d="M0 22 Q 50 2 100 22 T 200 22 T 300 22 T 400 22 T 500 22 T 600 22 T 700 22 T 800 22 V60 H0Z" fill="#1F7A80" />
        <path d="M0 34 Q 50 18 100 34 T 200 34 T 300 34 T 400 34 T 500 34 T 600 34 T 700 34 T 800 34 V60 H0Z" fill="#165E63" />
      </svg>
    </div>
  );
}

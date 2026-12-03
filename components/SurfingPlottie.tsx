/** Plottie surfing a wave. Shown while plans are being made. Motion stops for people who prefer reduced motion. */
export default function SurfingPlottie() {
  return (
    <div className="surf" aria-hidden="true">
      <span className="surf-sun" />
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

/** Still version of the artwork, shown without WebGL or when motion is reduced. */
export function StaticArt() {
  return (
    <svg
      className="scene-static"
      viewBox="0 0 800 600"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="static-ribbon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c2274f" />
          <stop offset="0.5" stopColor="#97002f" />
          <stop offset="1" stopColor="#5e0420" />
        </linearGradient>
        <pattern id="static-dots" width="14" height="10" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.3" fill="#9cc8e8" />
        </pattern>
        <linearGradient id="static-dots-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
        </linearGradient>
        <mask id="static-dots-mask">
          <path
            d="M0 470 C130 410 240 500 400 450 S660 400 800 460 V600 H0 Z"
            fill="url(#static-dots-fade)"
          />
        </mask>
      </defs>
      <path
        fill="url(#static-ribbon)"
        d="M800 70 C700 130 610 60 520 62 C470 63 430 90 400 130 C450 110 520 120 590 150 C520 260 420 400 300 600 H470 C520 430 590 280 690 170 C740 150 780 120 800 70 Z"
      />
      <rect width="800" height="600" fill="url(#static-dots)" mask="url(#static-dots-mask)" />
    </svg>
  );
}

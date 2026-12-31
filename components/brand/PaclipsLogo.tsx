export function PaclipsLogo({
  variant = "light",
  className = "",
}: {
  variant?: "light" | "dark";
  className?: string;
}) {
  const ink = variant === "dark" ? "#FFFFFF" : "#09132B";
  const accent = "#1546FF";
  const gold = "#F7C600";

  return (
    <span className={`paclips-wordmark ${className}`} aria-label="PACLIPS">
      <svg
        width="142"
        height="36"
        viewBox="0 0 142 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        {/* Layered play tile: a short-form frame with a clear forward motion cue. */}
        <rect x="3.5" y="4" width="27" height="27" rx="8.5" fill="#092EC7" opacity=".34" />
        <rect x="1" y="1.5" width="27" height="27" rx="8.5" fill={accent} />
        <path d="M3.8 8.5C3.8 5.9 5.9 3.8 8.5 3.8h12" stroke="#8FB0FF" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
        <path
          d="M10.6 8.5c0-.9.98-1.45 1.75-.98l7.4 4.48a1.15 1.15 0 0 1 0 1.98l-7.4 4.48c-.77.47-1.75-.08-1.75-.98V8.5Z"
          fill={gold}
          className="paclips-mark-play"
        />
        <rect x="8" y="23" width="13" height="2" rx="1" fill="#FFFFFF" fillOpacity="0.58" />
        {/* Compact wordmark tuned for nav and campaign surfaces. */}
        <text
          x="37"
          y="25"
          fill={ink}
          fontFamily="var(--font-red-hat-display), system-ui, sans-serif"
          fontWeight="900"
          fontSize="22"
          letterSpacing="-0.055em"
        >
          pa
          <tspan fill={accent}>clips</tspan>
        </text>
      </svg>
    </span>
  );
}

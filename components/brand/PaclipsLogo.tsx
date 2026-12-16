export function PaclipsLogo({
  variant = "light",
  className = "",
}: {
  variant?: "light" | "dark";
  className?: string;
}) {
  const ink = variant === "dark" ? "#FFFFFF" : "#09132B";
  const accent = "#174BFF";
  const gold = "#FFD000";

  return (
    <span className={`paclips-wordmark ${className}`} aria-label="PACLIPS">
      <svg
        width="124"
        height="30"
        viewBox="0 0 124 30"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        {/* Architectural broadcast play-frame mark */}
        <rect x="0.75" y="2.75" width="24.5" height="24.5" rx="7" fill={accent} />
        <path
          d="M10.4 9.5C10.4 8.78 11.18 8.34 11.8 8.71L18.45 12.71C19.05 13.07 19.05 13.93 18.45 14.29L11.8 18.29C11.18 18.66 10.4 18.22 10.4 17.5V9.5Z"
          fill={gold}
          className="paclips-mark-play"
        />
        <rect x="6.5" y="21.4" width="13" height="2.1" rx="1.05" fill="#FFFFFF" fillOpacity="0.45" />
        {/* Clean geometric wordmark */}
        <text
          x="33"
          y="21.5"
          fill={ink}
          fontFamily="var(--font-red-hat-display), system-ui, sans-serif"
          fontWeight="900"
          fontSize="19.5"
          letterSpacing="-0.045em"
        >
          pa
          <tspan fill={accent}>clips</tspan>
        </text>
      </svg>
    </span>
  );
}

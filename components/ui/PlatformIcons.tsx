export function PlatformBadge({ platform }: { platform: string }) {
  const key = platform.toUpperCase();
  if (key === "INSTAGRAM") {
    return (
      <span className="platform-chip" title="Instagram">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
        <span>Instagram</span>
      </span>
    );
  }
  if (key === "YOUTUBE") {
    return (
      <span className="platform-chip" title="YouTube">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
          <path d="M10 9.5 15.2 12 10 14.5v-5Z" fill="currentColor" stroke="none" />
        </svg>
        <span>YouTube</span>
      </span>
    );
  }
  return (
    <span className="platform-chip" title="TikTok">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
      </svg>
      <span>TikTok</span>
    </span>
  );
}

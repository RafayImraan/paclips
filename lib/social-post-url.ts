export type SupportedSocialPlatform = "TIKTOK" | "INSTAGRAM" | "YOUTUBE";
export type CanonicalSocialPost = { platform: SupportedSocialPlatform; canonicalUrl: string };

export function canonicalizeSocialPost(rawUrl: string): CanonicalSocialPost | null {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let platform: SupportedSocialPlatform | null = null;
    if ((host === "tiktok.com" || host.endsWith(".tiktok.com")) && (/\/.*\/video\/\d+/.test(url.pathname) || /^\/t\//.test(url.pathname))) platform = "TIKTOK";
    if ((host === "instagram.com" || host.endsWith(".instagram.com")) && /^\/(p|reel|reels|tv)\/[^/]+/i.test(url.pathname)) platform = "INSTAGRAM";
    if (host === "youtu.be" && /^\/[^/]+/.test(url.pathname)) platform = "YOUTUBE";
    if ((host === "youtube.com" || host.endsWith(".youtube.com")) && (/^\/(shorts|live|embed)\/[^/]+/.test(url.pathname) || url.pathname === "/watch" && url.searchParams.has("v"))) platform = "YOUTUBE";
    if (!platform) return null;
    url.hash = "";
    const videoId = platform === "YOUTUBE" && url.pathname === "/watch" ? url.searchParams.get("v") : null;
    url.search = videoId ? `?v=${encodeURIComponent(videoId)}` : "";
    return { platform, canonicalUrl: url.toString() };
  } catch {
    return null;
  }
}

export function socialPostIdentity(value: CanonicalSocialPost): string | null {
  const url = new URL(value.canonicalUrl);
  if (value.platform === "TIKTOK") {
    const video = url.pathname.match(/\/video\/(\d+)/i)?.[1];
    if (video) return `TIKTOK:${video}`;
    const short = url.pathname.match(/^\/t\/([^/]+)/i)?.[1];
    return short ? `TIKTOK:SHORT:${short}` : null;
  }
  if (value.platform === "INSTAGRAM") {
    const shortcode = url.pathname.match(/^\/(?:p|reel|reels|tv)\/([^/]+)/i)?.[1];
    return shortcode ? `INSTAGRAM:${shortcode}` : null;
  }
  const youtubeId = url.hostname.replace(/^www\./, "") === "youtu.be"
    ? url.pathname.split("/").filter(Boolean)[0]
    : url.pathname === "/watch"
      ? url.searchParams.get("v")
      : url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
  return youtubeId ? `YOUTUBE:${youtubeId}` : null;
}

export function isSameSocialPost(firstUrl: string, secondUrl: string) {
  const first = canonicalizeSocialPost(firstUrl);
  const second = canonicalizeSocialPost(secondUrl);
  if (!first || !second || first.platform !== second.platform) return false;
  const firstIdentity = socialPostIdentity(first);
  const secondIdentity = socialPostIdentity(second);
  return first.canonicalUrl === second.canonicalUrl || Boolean(firstIdentity && secondIdentity && firstIdentity === secondIdentity);
}

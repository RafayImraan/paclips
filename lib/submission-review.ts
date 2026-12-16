export type SubmissionPlatform = "TIKTOK" | "INSTAGRAM" | "YOUTUBE";
export type SubmissionReviewMode = "ADMIN" | "BRAND";

export type SubmissionPrecheckInput = {
  reviewMode: SubmissionReviewMode;
  requireVerifiedSocial: boolean;
  requirePostingOtp: boolean;
  baselineRequired: boolean;
  flags: string[];
  socialAccountId: string | null | undefined;
  socialHandle: string | null | undefined;
  linkedHandle: string | null;
  otpVerified: boolean;
  baselineCaptured: boolean;
  publicUrl: string;
};

export type SubmissionPrecheckCheck = { label: string; ok: boolean; detail: string };
export type SubmissionPrecheck = { passed: boolean; confidence: number; checks: SubmissionPrecheckCheck[] };

function normalizeHandle(handle: string | null | undefined) {
  return handle?.trim().toLowerCase().replace(/^@/, "") ?? "";
}

export function postHandleFromUrl(rawUrl: string, platform: SubmissionPlatform) {
  try {
    const url = new URL(rawUrl);
    const match = platform === "TIKTOK" ? url.pathname.match(/^\/@([^/]+)\/video\//i) : platform === "YOUTUBE" ? url.pathname.match(/^\/@([^/]+)\/(?:shorts|live)\//i) : null;
    return match?.[1]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export function youtubeEmbedId(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let candidate: string | null = null;
    if (host === "youtu.be") candidate = url.pathname.slice(1);
    else if (host === "youtube.com" || host.endsWith(".youtube.com")) {
      if (/^\/(shorts|live|embed)\/[^/]+/.test(url.pathname)) candidate = url.pathname.split("/")[2] ?? null;
      else if (url.pathname === "/watch") candidate = url.searchParams.get("v");
    }
    return candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

export function reviewSlaLabel(submittedAt: Date, now = new Date(), targetHours = 48) {
  const elapsedHours = Math.floor((now.getTime() - submittedAt.getTime()) / 3_600_000);
  if (elapsedHours < 0) return "Just submitted";
  if (elapsedHours < targetHours) return `${targetHours - elapsedHours}h to review SLA`;
  const overdue = elapsedHours - targetHours;
  return overdue === 0 ? "Review SLA reached" : `${overdue}h past review SLA`;
}

export type BotRiskInput = {
  flags: string[];
  verifiedAccountLinked: boolean;
  verifiedRequired: boolean;
  handleMatches: boolean;
  otpRequired: boolean;
  otpVerified: boolean;
  baselineRequired: boolean;
  baselineCaptured: boolean;
  publicUrl: string;
};

export function botRiskScore(input: BotRiskInput) {
  let score = 6;
  const reasons: string[] = [];
  if (input.verifiedRequired && !input.verifiedAccountLinked) { score += 25; reasons.push("No verified account linked"); }
  if (input.verifiedRequired && !input.handleMatches) { score += 12; reasons.push("Post profile could not be matched"); }
  if (input.otpRequired && !input.otpVerified) { score += 12; reasons.push("Posting OTP missing"); }
  if (input.baselineRequired && !input.baselineCaptured) { score += 10; reasons.push("View baseline unavailable"); }
  for (const flag of input.flags.slice(0, 6)) { score += 16; reasons.push(flag.split(":")[0] ?? flag); }
  if (!/^https:\/\/(www\.)?(tiktok\.com|instagram\.com|youtu\.be|youtube\.com)/i.test(input.publicUrl)) { score += 30; reasons.push("Unexpected post domain"); }
  return { score: Math.min(100, Math.max(0, Math.round(score))), reasons };
}

export function submissionPrecheck(input: SubmissionPrecheckInput): SubmissionPrecheck {
  const socialLinked = Boolean(input.socialAccountId);
  const handleMatches = normalizeHandle(input.socialHandle) === normalizeHandle(input.linkedHandle) || !input.linkedHandle;
  const checks: SubmissionPrecheckCheck[] = [
    { label: "Public HTTPS post link", ok: input.publicUrl.startsWith("https://"), detail: "A canonical public post URL was saved." },
    { label: "Verified account linked", ok: !input.requireVerifiedSocial || socialLinked, detail: socialLinked ? "A verified social account is connected." : "No connected account is required for this campaign." },
    { label: "Profile handle matches", ok: !input.requireVerifiedSocial ? handleMatches : Boolean(input.linkedHandle) && handleMatches, detail: input.linkedHandle ? `Post profile @${input.linkedHandle}` : "Platform did not expose a handle in the URL." },
    { label: "Posting OTP verified", ok: !input.requirePostingOtp || input.otpVerified, detail: input.requirePostingOtp ? "Posting instruction OTP is verified." : "This campaign does not require an OTP." },
    { label: "View baseline captured", ok: !input.baselineRequired || input.baselineCaptured, detail: input.baselineRequired ? "A baseline snapshot is stored." : "This campaign does not need a baseline." },
    { label: "No review flags", ok: input.flags.length === 0, detail: input.flags.length ? input.flags.join(" · ") : "No fraud, recency, or account flags." },
    { label: "Admin review mode", ok: input.reviewMode === "ADMIN", detail: input.reviewMode === "ADMIN" ? "PACLIPS QA owns this review." : "Brand moderation stays with the brand." },
  ];
  const passed = checks.every((check) => check.ok);
  const confidence = passed ? 0.96 : Math.max(0.4, Number((checks.filter((check) => check.ok).length / checks.length).toFixed(2)));
  return { passed, confidence, checks };
}

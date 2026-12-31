export type AssistantMode = "creator" | "brand" | "rules";

export type AssistantEntry = {
  id: string;
  mode: AssistantMode;
  category: string;
  title: string;
  /** Keywords & phrases in English + Roman Urdu — add/edit freely to train the desk */
  keywords: readonly string[];
  summary: string;
  bullets: readonly string[];
  metrics?: readonly { label: string; value: string }[];
  cta?:
    | { kind: "link"; label: string; href: string }
    | { kind: "brand-inquiry"; label: string };
  showLiveCampaigns?: boolean;
  followUps: readonly string[];
};

/**
 * PACLIPS Verified Knowledge Base.
 * Add new Q&As anywhere in this array — the matcher indexes them automatically
 * with zero API cost and zero hallucination risk.
 */
export const ASSISTANT_KB: readonly AssistantEntry[] = [
  {
    id: "live-campaigns",
    mode: "creator",
    category: "OPEN BRIEFS",
    title: "Currently active campaigns you can join",
    keywords: [
      "active campaigns", "live campaigns", "available briefs", "open briefs", "show campaigns",
      "kaunsi campaigns", "konsi campaign", "nayi campaign", "browse", "jobs", "work", "briefs",
    ],
    summary:
      "You can browse every active Clipping and UGC brief upfront—complete with PKR prize pools, eligible platforms, and Do/Don't rules—before cutting a single frame.",
    bullets: [
      "Open briefs let any signed-in creator join immediately.",
      "Application briefs require a verified social account on an eligible platform.",
      "Every publishable brief displays its confirmed funding, creator fee, view threshold, review mode, and payout terms.",
    ],
    metrics: [
      { label: "Pool Terms", value: "See each brief" },
      { label: "Threshold", value: "See each brief" },
      { label: "Platforms", value: "IG · TT · YT" },
    ],
    cta: { kind: "link", label: "Open full campaign board", href: "/campaigns" },
    showLiveCampaigns: true,
    followUps: [
      "How do I qualify for a prize pool?",
      "How long does QA review take?",
      "How do payouts work in Pakistan?",
    ],
  },
  {
    id: "how-to-start",
    mode: "creator",
    category: "GETTING STARTED",
    title: "How to start earning as a creator on PACLIPS",
    keywords: [
      "how to start", "start earning", "join paclips", "new creator", "beginner", "sign up",
      "kaise start", "shuru kaise", "account kaise banaye", "how it works", "kaam kaise",
    ],
    summary:
      "Three steps: pick a brief, publish a short-form clip on your own Instagram, TikTok, or YouTube account, and submit the live URL on PACLIPS.",
    bullets: [
      "Sign in to create your creator workspace automatically—no exclusivity or lock-in.",
      "Read the brief's Do/Don't rules, any supplied source assets, review owner, creator fee, and posting instructions before publishing.",
      "Submit your live link once; follow QA approval, eligible views, and leaderboard standing inside /dashboard.",
    ],
    metrics: [
      { label: "Step 01", value: "Pick brief" },
      { label: "Step 02", value: "Post & submit" },
      { label: "Step 03", value: "Review & settlement" },
    ],
    cta: { kind: "link", label: "Create creator account", href: "/signup?role=CREATOR&next=%2Fcampaigns" },
    followUps: [
      "Show me active campaigns",
      "Which platforms are supported?",
      "Do I need a minimum follower count?",
    ],
  },
  {
    id: "prize-pool-math",
    mode: "rules",
    category: "PAYOUT ECONOMICS",
    title: "How campaign prize pools and earnings are calculated",
    keywords: [
      "prize pool", "how much", "earn", "earnings", "calculate", "split", "money", "kitne paise",
      "kitna milta", "20000", "20k", "threshold", "qualify", "qualification", "share", "cpm", "payout math",
    ],
    summary:
      "Every campaign has its own funded pool, qualification threshold, and creator fee. Read the brief before joining; any calculator estimate is illustrative and not a guaranteed payout.",
    bullets: [
      "Formula: (Your approved eligible views ÷ Total qualified views across all creators) × Campaign Prize Pool.",
      "Only approved views count toward the qualification threshold shown on that campaign's brief.",
      "Each campaign shows its own creator rate, caps, threshold, and settlement terms. Never apply one brief's offer to another.",
    ],
    metrics: [
      { label: "Threshold", value: "Per campaign" },
      { label: "Pool Terms", value: "See each brief" },
      { label: "Model", value: "Proportional" },
    ],
    cta: { kind: "link", label: "Try the pool-share calculator", href: "/#calculator" },
    followUps: [
      "When and how are payouts sent?",
      "What are eligible views?",
      "Can I submit multiple clips to one campaign?",
    ],
  },
  {
    id: "payouts-withdrawal",
    mode: "rules",
    category: "SETTLEMENT & WITHDRAWALS",
    title: "Payout timing, methods, and withdrawals in Pakistan",
    keywords: [
      "withdraw", "withdrawal", "payout", "paise kab", "payment method", "jazzcash", "easypaisa",
      "bank transfer", "payoneer", "when paid", "kab milenge", "settlement", "minimum payout",
    ],
    summary:
      "A clip approval is not payment confirmation. Creator payouts become payable after the corresponding campaign funds clear and the brief's view, cap, and settlement checks finish. Track approval and payment separately in your Creator Dashboard.",
    bullets: [
      "Supported payout options inside your workspace include Bank Transfer, JazzCash, EasyPaisa, and Payoneer.",
      "Saved payout details are encrypted with AES-256-GCM; transfers are manually verified and recorded by the PACLIPS finance team.",
      "Approved transfer requests are handled in the weekly Friday (PKT) payout run; payment-provider delivery may take additional time.",
      "There is no guaranteed payout range across all campaigns. Each brief lists its own funded pool and eligibility rules; your final share depends on approved views, campaign closeout, and confirmed funding."
    ],
    metrics: [
      { label: "Methods", value: "Bank · JazzCash · EasyPaisa" },
      { label: "Security", value: "AES-256-GCM" },
      { label: "Timing", value: "Post-close audit" },
    ],
    cta: { kind: "link", label: "Open creator workspace", href: "/dashboard#creator-payouts" },
    followUps: [
      "How do campaign prize pools split?",
      "Why could a payout be held or frozen?",
      "Are there any creator fees?",
    ],
  },
  {
    id: "qa-review",
    mode: "rules",
    category: "QUALITY ASSURANCE",
    title: "Human QA review window and approval rules",
    keywords: [
      "qa", "review", "approval", "how long", "kitna time", "pending", "rejected", "reject kyun",
      "appeal", "resubmit", "resubmission", "feedback", "28", "48", "hours",
    ],
    summary:
      "Every submission is reviewed by the reviewer specified in its campaign settings, against the brief, Do/Don't rules, and content guidelines. Check the campaign for its target review window.",
    bullets: [
      "Submissions are checked for brief alignment, brand safety, disclosure tags, and authentic view signals.",
      "If a clip is rejected, you receive a specific rule-based reason—never a vague generic denial.",
      "Where a campaign allows resubmission, you can fix the feedback and upload a new version or file an appeal inside /dashboard.",
    ],
    metrics: [
      { label: "Review window", value: "See campaign brief" },
      { label: "Review", value: "Human-verified" },
      { label: "Appeals", value: "Supported" },
    ],
    cta: { kind: "link", label: "Read content guidelines", href: "/content-guidelines" },
    followUps: [
      "What causes a clip to get rejected?",
      "What is pre-approval draft upload?",
      "How does posting OTP work?",
    ],
  },
  {
    id: "rejection-reasons",
    mode: "rules",
    category: "CONTENT GUARDRAILS",
    title: "Common reasons a clip gets rejected or flagged",
    keywords: [
      "why rejected", "banned", "flagged", "bot", "fake views", "copyright", "music", "watermark",
      "rules", "guidelines", "do and dont", "mistake", "avoid",
    ],
    summary:
      "Clips are rejected when they break a campaign's Do/Don't rules, omit required disclosures, use uncleared copyrighted assets, or show suspicious view manipulation.",
    bullets: [
      "Never use uncleared commercial music or copyrighted third-party footage outside the approved source pack.",
      "Never repost identical cuts across multiple accounts or use view bots—flagged clips can have payouts frozen.",
      "Keep captions inside the 9:16 safe zone and avoid unsupported product or discount claims.",
    ],
    cta: { kind: "link", label: "View full content rules", href: "/content-guidelines" },
    followUps: [
      "Can I appeal a rejected clip?",
      "How long does QA review take?",
      "Which platforms are supported?",
    ],
  },
  {
    id: "platforms-posting",
    mode: "creator",
    category: "PLATFORMS & OWNERSHIP",
    title: "Supported platforms and creator-owned channels",
    keywords: [
      "platform", "instagram", "reels", "tiktok", "youtube", "shorts", "where to post",
      "kahan post", "own account", "my channel", "multiple clips", "followers",
    ],
    summary:
      "PACLIPS supports Instagram Reels, TikTok, and YouTube Shorts. You always publish natively on your own social accounts—you keep 100% ownership of your channel.",
    bullets: [
      "Check each campaign brief to confirm which of the 3 platforms are enabled for that pool.",
      "You can submit up to 5 public post URLs per submission batch for a single platform at a time.",
      "There are no country/location restrictions on where you live, as long as your content targets and engages the brief's Pakistani audience.",
    ],
    metrics: [
      { label: "Platforms", value: "IG · TikTok · YT" },
      { label: "Ownership", value: "100% Creator" },
      { label: "Audience", value: "Pakistan-focused" },
    ],
    cta: { kind: "link", label: "Read the creator guide", href: "/for-creators" },
    followUps: [
      "Do I need to verify my social account?",
      "Show me active campaigns",
      "How do I qualify for a prize pool?",
    ],
  },
  {
    id: "social-verification-otp",
    mode: "creator",
    category: "VERIFICATION & DRAFTS",
    title: "Social verification, posting OTP, and draft pre-approval",
    keywords: [
      "verify", "verification", "bio code", "otp", "draft", "pre-approval", "upload video",
      "social account", "connect account", "link account",
    ],
    summary:
      "Some campaigns require verified account ownership, a one-time posting OTP, or a pre-approval video draft upload before you publish publicly.",
    bullets: [
      "Social Verification: Link your IG/TikTok/YT handle in /dashboard and place the short verification code in your bio for admin check — PACLIPS never asks for your social passwords or login.",
      "Posting OTP (Email Code Only): For private briefs, PACLIPS emails you a 6-digit code to unlock brief posting instructions in your workspace. It never touches your TikTok, Instagram, or YouTube account.",
      "Draft Pre-Approval: Upload an MP4, WebM, MOV, or MKV draft (up to 25 MB) directly in /dashboard and wait for QA sign-off before posting live.",
    ],
    cta: { kind: "link", label: "Go to creator workspace", href: "/dashboard" },
    followUps: [
      "How long does QA review take?",
      "How do payouts work in Pakistan?",
      "Show me active campaigns",
    ],
  },
  {
    id: "brand-launch",
    mode: "brand",
    category: "BRAND CAMPAIGNS",
    title: "How brands launch a creator distribution campaign",
    keywords: [
      "brand", "business", "promote", "advertise", "launch campaign", "hire creators", "marketing",
      "apna brand", "product promote", "reach", "sales", "company", "agency",
    ],
    summary:
      "PACLIPS helps brands prepare short-form creator briefs, set review rules, and follow verified post links and view snapshots.",
    bullets: [
      "Step 1 — Align: Share your product drop, target Pakistani audience, platforms, and budget range via our brand inquiry form.",
      "Step 2 — Brief & Guardrails: Lock Do/Don't brand safety rules, any supplied assets, prize pool, review mode, creator fee, and the campaign-specific view threshold.",
      "Step 3 — QA & Reporting: Submissions are reviewed according to each campaign's review mode; view counts are provider-checked or manually recorded with evidence in the Brand Workspace.",
    ],
    metrics: [
      { label: "Distribution", value: "IG · TikTok · YT" },
      { label: "Moderation", value: "Human QA" },
      { label: "Reporting", value: "Live URLs + CSV" },
    ],
    cta: { kind: "brand-inquiry", label: "Launch a brand campaign" },
    followUps: [
      "What budget do brands need?",
      "Does PACLIPS guarantee viral views or placement?",
      "How does brand billing and funding work?",
    ],
  },
  {
    id: "brand-budget-billing",
    mode: "brand",
    category: "BRAND BUDGET & FUNDING",
    title: "Brand campaign budgets, funding, and reporting",
    keywords: [
      "brand budget", "pricing", "cost", "how much for brands", "funding", "bank transfer",
      "invoice", "stripe", "csv report", "brand billing", "fee",
    ],
    summary:
      "Brands fund campaign prize pools transparently via verified manual bank transfer before creator payouts settle—with zero hidden spend and full CSV reporting.",
    bullets: [
      "Inquiry budgets range from Under PKR 500,000 up to PKR 5,000,000+ depending on campaign scale and number of briefs.",
      "A funding request inside /brand/billing is verified manually by the PACLIPS finance team before updating your confirmed balance.",
      "Export live campaign metrics (views, spend, cost per 1K views, approved submissions) anytime via CSV from your Brand Dashboard.",
    ],
    metrics: [
      { label: "Funding", value: "Verified Transfer" },
      { label: "Exports", value: "CSV Reports" },
      { label: "Access", value: "Team-Reviewed" },
    ],
    cta: { kind: "brand-inquiry", label: "Request brand proposal" },
    followUps: [
      "How do brands launch a campaign?",
      "Does PACLIPS guarantee algorithm placement?",
      "Can our brand team review submissions?",
    ],
  },
  {
    id: "brand-guarantees",
    mode: "brand",
    category: "TRANSPARENCY & POLICY",
    title: "Algorithm placement, brand safety, and reporting honesty",
    keywords: [
      "guarantee", "guaranteed views", "viral", "algorithm", "placement", "brand safety",
      "moderation", "brand review", "fake", "metrics",
    ],
    summary:
      "PACLIPS never promises guaranteed platform algorithm placement—instead, we multiply brand-safe distribution opportunities across real creator feeds and report only verifiable metrics.",
    bullets: [
      "Approved submissions and public post URLs are displayed. View snapshots come from the configured provider or are manually entered by a PACLIPS reviewer with evidence; when no provider is configured, counts update only after manual review.",
      "Campaigns default to PACLIPS human QA review, with optional per-campaign Brand Review mode for teams that want direct approval control.",
      "Creators only qualify for the prize pool after crossing the campaign's eligible view threshold with QA-approved posts.",
    ],
    cta: { kind: "link", label: "Explore For Brands", href: "/for-brands" },
    followUps: [
      "How do brands launch a campaign?",
      "What budget do brands need?",
      "Talk to the PACLIPS team",
    ],
  },
  {
    id: "contact-support",
    mode: "rules",
    category: "HUMAN SUPPORT",
    title: "Reach the PACLIPS team directly",
    keywords: [
      "contact", "support", "help", "human", "email", "dispute", "account issue", "privacy",
      "data deletion", "talk to team", "rabta", "madad",
    ],
    summary:
      "Need help with a specific account, submission appeal, privacy request, or custom brand deal? Message the PACLIPS team through the Contact page; response times can vary.",
    bullets: [
      "Use /contact for creator support, account help, or privacy & data deletion requests.",
      "Use the Brand Inquiry modal for new campaign planning and workspace onboarding.",
      "All privacy, terms, and data deletion policies are published transparently in the footer.",
    ],
    cta: { kind: "link", label: "Open contact form", href: "/contact" },
    followUps: [
      "Show me active campaigns",
      "How do payouts work in Pakistan?",
      "How do brands launch a campaign?",
    ],
  },
];

export const MODE_PROMPTS: Record<AssistantMode, readonly string[]> = {
  creator: [
    "Show me active campaigns right now",
    "How do I start earning on PACLIPS?",
    "Kitne views par prize pool milta hai?",
    "Which platforms are supported?",
  ],
  brand: [
    "How do brands launch a campaign?",
    "What budget and funding options exist?",
    "How does QA and brand safety work?",
    "Show active briefs for reference",
  ],
  rules: [
    "How does the campaign-specific view-threshold pool split work?",
    "JazzCash / Bank payout kab aur kaise milta hai?",
    "How long does human QA review take?",
    "Why do clips get rejected or flagged?",
  ],
};

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b20k\b/g, "20000")
    .replace(/\b80k\b/g, "80000")
    .replace(/\big\b|\binsta\b/g, "instagram")
    .replace(/\byt\b/g, "youtube")
    .replace(/\btt\b/g, "tiktok")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type MatchResult = {
  entry: AssistantEntry | null;
  confidence: "high" | "medium" | "fallback";
  related: AssistantEntry[];
};

/**
 * Fast, deterministic weighted keyword + phrase matcher (< 2ms, zero hallucination).
 */
export function matchAssistantQuery(rawQuery: string, activeMode: AssistantMode): MatchResult {
  const normalized = normalizeText(rawQuery);
  if (!normalized) {
    return { entry: null, confidence: "fallback", related: ASSISTANT_KB.slice(0, 3) as AssistantEntry[] };
  }
  const tokens = normalized.split(" ").filter((t) => t.length >= 2);

  const scored = ASSISTANT_KB.map((entry) => {
    let score = 0;

    // 1. Exact phrase matches in keywords (strongest signal)
    for (const kw of entry.keywords) {
      const nkw = normalizeText(kw);
      if (!nkw) continue;
      if (normalized.includes(nkw)) {
        score += nkw.includes(" ") ? 14 : 8;
      } else {
        const kwTokens = nkw.split(" ");
        for (const t of tokens) {
          if (kwTokens.some((kt) => kt === t || (t.length >= 4 && kt.length >= 4 && (kt.startsWith(t) || t.startsWith(kt))))) {
            score += 3.5;
          }
        }
      }
    }

    // 2. Title & summary token overlap
    const titleNorm = normalizeText(entry.title);
    const bodyNorm = normalizeText(`${entry.summary} ${entry.bullets.join(" ")}`);
    for (const t of tokens) {
      if (titleNorm.includes(t)) score += 3;
      else if (bodyNorm.includes(t)) score += 1.2;
    }

    // 3. Gentle mode tie-breaker (never overrides a strong topical hit)
    if (score > 0 && entry.mode === activeMode) score += 1.5;

    return { entry, score };
  }).sort((a, b) => b.score - a.score);

  const top = scored[0];
  if (!top || top.score < 4.5) {
    return {
      entry: null,
      confidence: "fallback",
      related: scored.slice(0, 3).map((s) => s.entry),
    };
  }

  return {
    entry: top.entry,
    confidence: top.score >= 10 ? "high" : "medium",
    related: scored
      .slice(1, 4)
      .filter((s) => s.score >= 3)
      .map((s) => s.entry),
  };
}

import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Lock, Plus, ShieldCheck } from "lucide-react";
import { campaignPoolCents, isCampaignReadyForCreators } from "@/lib/campaign-economics";
import { prisma } from "@/lib/prisma";
import { formatPkr } from "@/lib/money";
import { calculatePrizePoolEarnings } from "@/server/campaigns/economics";
import { auth } from "@/auth";
import { JoinCampaignButton } from "@/components/creator/JoinCampaignButton";
import { CampaignApplicationForm } from "@/components/creator/CampaignApplicationForm";
import { StickyCta } from "@/components/public/StickyCta";
import { ShareBriefButton } from "@/components/campaigns/ShareBriefButton";
import { showcaseCampaigns } from "@/content/showcase-campaigns";
import { constantTimeEqual } from "@/server/security/guards";
import { absoluteUrl, breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";
import { PartnerCampaignExperience } from "@/components/campaigns/PartnerCampaignExperience";
import { isPartnerCampaignPublishable } from "@/server/partner-campaigns/policy";

export const dynamic = "force-dynamic";

type RulesShape = { do?: unknown; dont?: unknown };
function textList(rules: unknown, key: keyof RulesShape) {
  if (typeof rules !== "object" || rules === null || !(key in rules)) return [];
  const value = (rules as RulesShape)[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}
const FALLBACK_COVERS = [
  "/images/campaigns/karachi-roast.jpg",
  "/images/campaigns/pulse-audio.jpg",
  "/images/campaigns/campus-drivers.jpg",
  "/images/campaigns/noor-botanicals.jpg",
  "/images/campaigns/velocity-run.jpg",
  "/images/campaigns/finpay-wallet.jpg",
] as const;

function resolveDetailCover(raw: string | null | undefined, slug: string): string {
  const thumb = raw?.trim();
  if (thumb && (thumb.startsWith("https://") || thumb.startsWith("/images/campaigns/"))) return thumb;
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return FALLBACK_COVERS[hash % FALLBACK_COVERS.length];
}

function safeResourceUrl(raw: string | null | undefined) {
  if (!raw) return null;
  if (raw.startsWith("/")) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function creatorFeeLabel(feeBps: number) {
  const percent = feeBps / 100;
  return `${Number.isInteger(percent) ? percent : percent.toFixed(2)}%`;
}

type LeaderboardRow = { rank: number; name: string; clips: number; eligibleViews: number; qualified: boolean; amountCents: number };

async function fetchDbCampaign(slug: string) {
  try {
    return await prisma.campaign.findFirst({
      where: { slug, brand: { slug: { not: { startsWith: "admin-qa-" } } }, NOT: { brand: { slug: "paclips-house" } } },
      include: {
        brand: { select: { name: true, verified: true, logo: true, ownerId: true } },
        _count: { select: { members: true } },
        leaderboardEntries: { orderBy: [{ rank: "asc" }], include: { user: { select: { name: true } } } },
      },
    });
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await fetchDbCampaign(slug);
  if (db && (db.status === "ACTIVE" || db.status === "COMPLETED") && isCampaignReadyForCreators(db)) {
    if (db.accessType === "PRIVATE") return { title: "Private campaign", robots: { index: false, follow: false } };
    const cover = resolveDetailCover(db.thumbnail, slug);
    const ogImg = cover.startsWith("https://") ? cover : absoluteUrl(cover);
    const description = `${db.brand.name} ${db.type.toLowerCase()} campaign (${formatPkr(campaignPoolCents(db))} prize pool, ${creatorFeeLabel(db.creatorFeeBps)} creator fee). ${db.brief.slice(0, 120)}`;
    return {
      title: `${db.title} — ${formatPkr(campaignPoolCents(db))} Pool`,
      description,
      alternates: { canonical: `/campaigns/${slug}` },
      openGraph: {
        title: `${db.title} — PACLIPS`,
        description,
        url: absoluteUrl(`/campaigns/${slug}`),
        type: "article",
        images: [{ url: ogImg, alt: db.title }],
      },
      twitter: { card: "summary_large_image", title: db.title, description, images: [ogImg] },
    };
  }
  const partner = await prisma.partnerCampaign.findUnique({ where: { id: slug } }).catch(() => null);
  if (partner?.publishedAt && isPartnerCampaignPublishable(partner) && partner.localTitle) {
    const description = partner.localBrief?.slice(0, 160) ?? "PACLIPS-managed creator campaign brief for Pakistan-based creators.";
    return {
      title: `${partner.localTitle} · PACLIPS`,
      description,
      alternates: { canonical: `/campaigns/${slug}` },
      openGraph: { title: `${partner.localTitle} · PACLIPS`, description, url: absoluteUrl(`/campaigns/${slug}`), type: "article" },
      twitter: { card: "summary_large_image", title: `${partner.localTitle} · PACLIPS`, description },
    };
  }
  const fallback = process.env.NODE_ENV !== "production" ? showcaseCampaigns.find((c) => c.slug === slug) : null;
  if (fallback) {
    const ogImg = absoluteUrl(resolveDetailCover(fallback.thumbnail, slug));
    return {
      title: fallback.title,
      description: `${fallback.brand.name} campaign — ${fallback.brief.slice(0, 140)}`,
      alternates: { canonical: `/campaigns/${slug}` },
      openGraph: { title: fallback.title, images: [{ url: ogImg, alt: fallback.title }] },
    };
  }
  return { title: "Campaign not found", robots: { index: false, follow: false } };
}

export default async function CampaignDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const inviteToken = Array.isArray(query.invite) ? query.invite[0] ?? "" : query.invite ?? "";

  const dbCampaign = await fetchDbCampaign(slug);
  if (!dbCampaign) {
    const partner = await prisma.partnerCampaign.findUnique({ where: { id: slug } }).catch(() => null);
    if (partner?.publishedAt && isPartnerCampaignPublishable(partner)) return <PartnerCampaignExperience id={slug} query={query} />;
  }
  const fallback = process.env.NODE_ENV !== "production" && !dbCampaign ? showcaseCampaigns.find((c) => c.slug === slug) : null;
  if (!dbCampaign && !fallback) notFound();
  if (dbCampaign && ((dbCampaign.status !== "ACTIVE" && dbCampaign.status !== "COMPLETED") || !isCampaignReadyForCreators(dbCampaign) || (dbCampaign.accessType === "PRIVATE" && !constantTimeEqual(inviteToken, dbCampaign.inviteToken)))) {
    notFound();
  }

  const session = await auth().catch(() => null);
  const title = dbCampaign ? dbCampaign.title : fallback!.title;
  const brief = dbCampaign ? dbCampaign.brief : fallback!.brief;
  const brandName = dbCampaign ? dbCampaign.brand.name : fallback!.brand.name;
  const brandVerified = dbCampaign ? dbCampaign.brand.verified : fallback!.brand.verified;
  const type = dbCampaign ? dbCampaign.type : fallback!.type;
  const category = dbCampaign ? dbCampaign.category : fallback!.category;
  const platforms = dbCampaign ? dbCampaign.platforms : fallback!.platforms;
  const accessType = dbCampaign ? dbCampaign.accessType : fallback!.accessType ?? "OPEN";
  const threshold = dbCampaign ? dbCampaign.entryViewsThreshold || 20_000 : fallback!.entryViewsThreshold || 20_000;
  const poolCents = dbCampaign ? campaignPoolCents(dbCampaign) : campaignPoolCents(fallback!);
  const creatorFeeBps = dbCampaign?.creatorFeeBps ?? fallback?.creatorFeeBps ?? 0;
  const feePercent = creatorFeeLabel(creatorFeeBps);
  const keepPercent = creatorFeeLabel(Math.max(0, 10_000 - Math.min(10_000, creatorFeeBps)));
  const spentCents = dbCampaign ? dbCampaign.spentCents : fallback!.spentCents;
  const membersCount = dbCampaign ? dbCampaign._count.members : fallback!._count?.members ?? 0;
  const budgetPercent = poolCents > 0 ? Math.min(100, Math.round((spentCents / poolCents) * 100)) : 0;
  const doRules = dbCampaign ? textList(dbCampaign.rules, "do") : fallback!.rules.do;
  const dontRules = dbCampaign ? textList(dbCampaign.rules, "dont") : fallback!.rules.dont;
  const termsSummary = fallback ? fallback.terms : `Prize pool of ${formatPkr(poolCents)} shared proportionally among QA-approved creators reaching ${threshold.toLocaleString("en-US")}+ eligible views. Creator fee: ${feePercent}.`;
  const coverSrc = resolveDetailCover(dbCampaign ? dbCampaign.thumbnail : fallback!.thumbnail, slug);
  const folderUrl = dbCampaign ? safeResourceUrl(dbCampaign.contentFolderUrl) : null;
  const requestedUrl = `/campaigns/${slug}${inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : ""}`;
  const joinUrl = `/login?next=${encodeURIComponent(requestedUrl)}`;

  let membership: { status: string } | null = null;
  let verifiedAccounts: Array<{ id: string; platform: string; handle: string }> = [];
  let leaderboardRows: LeaderboardRow[] = fallback ? fallback.leaderboard : [];
  let finalLeaderboard = false;

  if (dbCampaign) {
    finalLeaderboard = Boolean(dbCampaign.leaderboardLockedAt);
    if (session?.user?.role === "CREATOR") {
      try {
        membership = await prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId: dbCampaign.id, userId: session.user.id } }, select: { status: true } });
        verifiedAccounts = await prisma.socialAccount.findMany({ where: { creatorProfile: { userId: session.user.id }, verified: true, platform: { in: dbCampaign.platforms } }, select: { id: true, platform: true, handle: true } });
      } catch { membership = null; }
    }
    if (finalLeaderboard) {
      leaderboardRows = dbCampaign.leaderboardEntries.map((e, i) => ({ rank: e.rank || i + 1, name: e.user.name?.trim() || "Creator", clips: e.approvedClips, eligibleViews: e.eligibleViews, qualified: e.qualified, amountCents: e.amountCents }));
    } else {
      try {
        const subs = await prisma.submission.findMany({ where: { campaignId: dbCampaign.id, status: "APPROVED" }, select: { id: true, userId: true, user: { select: { name: true } }, baselineViews: true, snapshots: { orderBy: [{ capturedAt: "desc" }, { id: "desc" }], take: 1, select: { views: true } } } });
        const live = calculatePrizePoolEarnings({ poolCents, threshold, submissions: subs.map((s) => ({ id: s.id, userId: s.userId, views: s.snapshots[0]?.views ?? 0, baselineViews: s.baselineViews })) });
        const byUser = new Map<string, { name: string; clips: number; eligibleViews: number }>();
        for (const s of subs) {
          const r = byUser.get(s.userId) ?? { name: s.user.name?.trim() || "Creator", clips: 0, eligibleViews: 0 };
          r.clips += 1;
          r.eligibleViews += live.eligibleViewsBySubmission.get(s.id) ?? 0;
          byUser.set(s.userId, r);
        }
        leaderboardRows = [...byUser.entries()].map(([uid, r]) => ({ rank: 1, name: r.name, clips: r.clips, eligibleViews: r.eligibleViews, qualified: live.qualifyingUserIds.has(uid), amountCents: live.byUser.get(uid) ?? 0 })).sort((a, b) => b.eligibleViews - a.eligibleViews).map((r, i) => ({ ...r, rank: i + 1 }));
      } catch { leaderboardRows = []; }
    }
  }

  const canAccessAssets = (session?.user?.role === "CREATOR" && membership && membership.status !== "LEFT") || (dbCampaign && session?.user?.role === "BRAND" && dbCampaign.brand.ownerId === session.user.id) || session?.user?.role === "ADMIN";
  const reviewOwner = dbCampaign?.reviewMode === "BRAND" ? "the brand team" : "PACLIPS";
  const reviewTargetHours = dbCampaign?.reviewDeadlineHours ?? 48;
  const detailFaqs = [
    ["How are views verified?", `${reviewOwner} reviews each submission against this brief. The qualification threshold is ${threshold.toLocaleString("en-US")} eligible views.`],
    ["What is the review target?", `This campaign's target review window is ${reviewTargetHours} hours.`],
    ["Can I post on multiple platforms?", "Yes—across any platform listed in this brief on accounts you own."],
    ["When do payouts settle?", "After campaign close, confirmed funding, and final view and review checks."],
  ] as const;

  const detailJsonLd = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Campaigns", path: "/campaigns" },
      { name: title, path: `/campaigns/${slug}` },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Offer",
      name: title,
      description: brief,
      url: absoluteUrl(`/campaigns/${slug}`),
      priceCurrency: "PKR",
      price: (poolCents / 100).toFixed(0),
      availability: "https://schema.org/InStock",
      seller: { "@type": "Organization", name: brandName },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: detailFaqs.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(detailJsonLd) }} />
      <section className="ed-detail-hero">
        <div className="ed-wrap">
          <Link href="/campaigns" className="ed-label" style={{ color: "rgba(255,255,255,0.65)", display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 20 }}>
            <ArrowLeft size={14} /> All campaigns
          </Link>
          <div className="ed-detail-hero-grid">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <span className="ed-photo-stamp is-clipping" style={{ position: "static" }}>{type === "CLIPPING" ? "Clipping" : "UGC"}</span>
                <span className="ed-label" style={{ color: "rgba(255,255,255,0.7)" }}>{category}</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 700 }}>
                  {brandName}
                  {brandVerified && <span className="ed-verified-dot"><Check size={9} strokeWidth={3} /></span>}
                </span>
              </div>
              <h1>{title}</h1>
              <p>{brief}</p>
              <div className="mono" style={{ marginTop: 18, fontSize: 12, color: "var(--yellow)" }}>
                {platforms.join(" · ")}
              </div>
            </div>
            <div style={{ aspectRatio: "4/3", overflow: "hidden", borderRadius: 4, border: "1px solid var(--rule-dark)" }}>
              <Image src={coverSrc} alt={title} width={1200} height={900} sizes="(max-width: 900px) 100vw, 45vw" unoptimized style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
          </div>
        </div>
      </section>

      <div className="ed-wrap ed-detail-body">
        <div>
          <section className="ed-detail-block">
            <span className="ed-label">CREATIVE GUARDRAILS</span>
            <h2>What the brief requires</h2>
            <div className="ed-rules-two">
              <div className="ed-rule-col is-do">
                <h3>Do</h3>
                <ul>{(doRules.length ? doRules : ["Follow the brief and disclose the paid partnership."]).map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
              <div className="ed-rule-col is-dont">
                <h3>Don&apos;t</h3>
                <ul>{(dontRules.length ? dontRules : ["Avoid uncleared music or unverified claims."]).map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            </div>
          </section>

          <section className="ed-detail-block">
            <span className="ed-label">POOL TERMS</span>
            <h2>Qualification &amp; settlement</h2>
            <p style={{ marginTop: 12, color: "var(--ink-2)", fontSize: 15.5, lineHeight: 1.7 }}>{termsSummary}</p>
          </section>

          <section className="ed-detail-block">
            <span className="ed-label">{finalLeaderboard ? "FINAL STANDINGS" : "PROVISIONAL LEADERBOARD"}</span>
            <h2>Approved clips &amp; views</h2>
            {leaderboardRows.length > 0 ? (
              <div style={{ marginTop: 16, borderTop: "1px solid var(--rule-strong)" }}>
                {leaderboardRows.map((row) => (
                  <div className="ed-lb-row" key={`${row.rank}-${row.name}`}>
                    <strong className="mono" style={{ color: "var(--cobalt)" }}>#{row.rank}</strong>
                    <div className="ed-lb-user">
                      <strong style={{ display: "block" }}>{row.name}</strong>
                      <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>{row.clips} approved {row.clips === 1 ? "clip" : "clips"}</span>
                    </div>
                    <span className="mono ed-lb-views">{row.eligibleViews.toLocaleString()} views</span>
                    <strong className="mono ed-lb-amount">{formatPkr(row.amountCents)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ marginTop: 12, color: "var(--ink-muted)" }}>Standings appear once approved submissions log eligible views.</p>
            )}
          </section>

          <section className="ed-detail-block">
            <span className="ed-label">SOURCE ASSETS</span>
            <h2>Raw footage pack</h2>
            {folderUrl && canAccessAssets ? (
              <div style={{ marginTop: 14 }}>
                <a href={folderUrl} target="_blank" rel="noreferrer" className="ed-btn ed-btn-ink ed-btn-sm">Open asset folder <ArrowRight aria-hidden="true" /></a>
              </div>
            ) : folderUrl ? (
              <div className="ed-notice" style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 10 }}>
                <Lock size={15} color="var(--cobalt)" />
                <span>Join this brief as a creator to unlock its approved source assets.</span>
              </div>
            ) : (
              <p style={{ marginTop: 14, color: "var(--ink-muted)" }}>No source folder is attached to this brief. Create original content using the campaign rules above.</p>
            )}
          </section>

          <section>
            <span className="ed-label">FAQ</span>
            <h2 style={{ marginTop: 8, marginBottom: 16, fontSize: 26, fontWeight: 800 }}>Before you join</h2>
            <div className="ed-faq-list">
              {detailFaqs.map(([q, a]) => (
                <details className="ed-faq-item" key={q}>
                  <summary><span>{q}</span><Plus size={16} className="ed-faq-plus" /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <aside className="ed-join-rail" id="join-panel" aria-label="Join campaign">
          <div>
            <span className="ed-label">CAMPAIGN POOL</span>
            <div className="mono" style={{ marginTop: 6, fontSize: 34, fontWeight: 700 }}>{formatPkr(poolCents)}</div>
            <p style={{ marginTop: 6, fontSize: 13.5, color: "var(--ink-2)" }}>
              Qualify at {threshold.toLocaleString()}+ eligible views on approved cuts.
            </p>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--ink-muted)" }} className="mono">
              <span>{membersCount >= 10 ? `${membersCount} joined` : `Open brief · ${feePercent} creator fee`}</span>
              <span>{formatPkr(Math.max(0, poolCents - spentCents))} left</span>
            </div>
            <div className="ed-pool-hairline" style={{ marginTop: 8 }}>
              <span style={{ width: `${Math.max(4, budgetPercent)}%` }} />
            </div>
          </div>
          {dbCampaign && session?.user?.role === "CREATOR" ? (
            accessType === "APPLICATION" && !(membership && membership.status !== "LEFT") ? (
              <CampaignApplicationForm campaignId={dbCampaign.id} questions={dbCampaign.applicationQuestions} accounts={verifiedAccounts} />
            ) : (
              <JoinCampaignButton campaignId={dbCampaign.id} inviteToken={dbCampaign.accessType === "PRIVATE" ? inviteToken : ""} joined={Boolean(membership && membership.status !== "LEFT")} />
            )
          ) : (
            <Link href={joinUrl} className="ed-btn ed-btn-cobalt" data-magnetic>
              Sign in to join <ArrowRight aria-hidden="true" />
            </Link>
          )}
          <ShareBriefButton title={title} />
          <div style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 12.5, color: "var(--ink-muted)", borderTop: "1px solid var(--rule)", paddingTop: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ShieldCheck size={15} color="var(--green)" />
              <span>{feePercent} creator fee · Keep {keepPercent} of your share</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Check size={14} color="var(--cobalt)" />
              <span>{dbCampaign?.reviewMode === "BRAND" ? `Brand review · ${reviewTargetHours}h target` : `PACLIPS human review · ${reviewTargetHours}h target`}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Check size={14} color="var(--cobalt)" />
              <span>JazzCash · EasyPaisa · Bank transfer</span>
            </div>
          </div>
        </aside>
      </div>

      <StickyCta href={joinUrl} title={title} label="Join brief" detail={`${formatPkr(poolCents)} pool · ${threshold.toLocaleString()}+ views`} hideId="join-panel" />
    </main>
  );
}

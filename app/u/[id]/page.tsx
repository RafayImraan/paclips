import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { computeCreatorTier } from "@/lib/creator-tier";
import { eligibleViews } from "@/server/campaigns/economics";
import { absoluteUrl, breadcrumbJsonLd, safeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { name: true, role: true, suspendedAt: true },
    });
    if (!user || user.suspendedAt || user.role !== "CREATOR") {
      return { title: "Creator not found", robots: { index: false, follow: false } };
    }
    const display = user.name?.trim() || "PACLIPS Creator";
    return {
      title: `${display} — Verified Creator`,
      description: `Verified PACLIPS creator portfolio, QA approval rate, and eligible short-form views for ${display}.`,
      alternates: { canonical: `/u/${id}` },
    };
  } catch {
    return { title: "Creator profile" };
  }
}

export default async function CreatorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id || id.length > 40) notFound();

  let user: {
    id: string;
    name: string | null;
    role: string;
    suspendedAt: Date | null;
    createdAt: Date;
    creatorProfile: {
      bio: string | null;
      socialAccounts: Array<{ id: string; platform: string; handle: string; verified: boolean }>;
    } | null;
    submissions: Array<{
      id: string;
      platform: string;
      url: string;
      status: string;
      contentReviewStatus: string;
      contentReviewPassedAt: Date | null;
      flags: string[];
      baselineViews: number;
      submittedAt: Date;
      campaign: { title: string; slug: string; brand: { name: string } };
      snapshots: Array<{ views: number }>;
    }>;
  } | null = null;

  try {
    user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        role: true,
        suspendedAt: true,
        createdAt: true,
        creatorProfile: {
          select: {
            bio: true,
            socialAccounts: {
              where: { verified: true },
              select: { id: true, platform: true, handle: true, verified: true },
            },
          },
        },
        submissions: {
          orderBy: { submittedAt: "desc" },
          take: 40,
          select: {
            id: true,
            platform: true,
            url: true,
            status: true,
            contentReviewStatus: true,
            contentReviewPassedAt: true,
            flags: true,
            baselineViews: true,
            submittedAt: true,
            campaign: { select: { title: true, slug: true, brand: { select: { name: true } } } },
            snapshots: { orderBy: { capturedAt: "desc" }, take: 1, select: { views: true } },
          },
        },
      },
    });
  } catch {
    notFound();
  }

  if (!user || user.suspendedAt || user.role !== "CREATOR") notFound();

  const approved = user.submissions.filter((s) => s.status === "APPROVED");
  const contentPassedClips = user.submissions.filter((s) => (s.contentReviewPassedAt !== null && s.contentReviewStatus !== "REJECTED") || (s.contentReviewStatus === "LEGACY" && s.status === "APPROVED"));
  const rejected = user.submissions.filter((s) => s.contentReviewStatus === "REJECTED" || s.contentReviewStatus === "LEGACY" && s.status === "REJECTED");
  const flagged = user.submissions.filter((s) => s.flags.length > 0);

  const approvedWithViews = approved
    .map((s) => ({
      ...s,
      views: eligibleViews(s.snapshots[0]?.views ?? 0, s.baselineViews),
    }))
    .sort((a, b) => b.views - a.views);

  const totalEligibleViews = approvedWithViews.reduce((sum, s) => sum + s.views, 0);
  const verifiedSocials = user.creatorProfile?.socialAccounts ?? [];
  const tier = computeCreatorTier({
    approvedClips: contentPassedClips.length,
    rejectedClips: rejected.length,
    flaggedClips: flagged.length,
    totalEligibleViews,
    verifiedSocialCount: verifiedSocials.length,
  });

  const displayName = user.name?.trim() || "PACLIPS Creator";
  const profileJsonLd = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: displayName, path: `/u/${user.id}` },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: absoluteUrl(`/u/${user.id}`),
      mainEntity: {
        "@type": "Person",
        name: displayName,
        description: user.creatorProfile?.bio || `Verified ${tier.label} on PACLIPS with ${totalEligibleViews.toLocaleString()} verified eligible views.`,
      },
    },
  ];

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(profileJsonLd) }} />
      <section className="ed-obsidian-band" style={{ paddingBlock: "clamp(40px, 5.5vw, 72px)" }}>
        <div className="ed-wrap">
          <Link href="/campaigns" className="ed-label" style={{ color: "rgba(255,255,255,0.65)", display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 22 }}>
            <ArrowLeft size={14} /> Active briefs
          </Link>

          <div className="ed-page-header-grid">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span className={`ed-photo-stamp${tier.badgeColor === "gold" ? " is-clipping" : ""}`} style={{ position: "static" }}>
                  {tier.label}
                </span>
                <span className="ed-label" style={{ color: "var(--yellow)" }}>
                  VERIFIED PACLIPS CREATOR
                </span>
              </div>
              <h1 style={{ marginTop: 14, color: "#fff", fontSize: "clamp(36px, 5vw, 64px)", fontWeight: 900, lineHeight: 0.96 }}>
                {displayName}
              </h1>
              {user.creatorProfile?.bio && (
                <p style={{ marginTop: 14, color: "rgba(255,255,255,0.78)", maxWidth: "52ch", fontSize: 16 }}>
                  {user.creatorProfile.bio}
                </p>
              )}
              {verifiedSocials.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 18 }}>
                  {verifiedSocials.map((acc) => (
                    <span
                      key={acc.id}
                      className="mono"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "5px 10px",
                        borderRadius: 3,
                        border: "1px solid rgba(255,255,255,0.2)",
                        fontSize: 11.5,
                        color: "#fff",
                      }}
                    >
                      <Check size={11} color="#f7c600" />
                      {acc.platform} · @{acc.handle.replace(/^@/, "")}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="ed-aside-rule-dark ed-aside-stack">
              <div>
                <span className="ed-label" style={{ color: "rgba(255,255,255,0.5)" }}>TRUST SCORE</span>
                <div className="mono" style={{ fontSize: 28, fontWeight: 700, color: "var(--yellow)", marginTop: 2 }}>
                  {tier.trustScore} / 100
                </div>
              </div>
              <div>
                <span className="ed-label" style={{ color: "rgba(255,255,255,0.5)" }}>QA APPROVAL RATE</span>
                <div className="mono" style={{ fontWeight: 700, color: "#fff", marginTop: 2 }}>{tier.approvalRatePct}%</div>
              </div>
              <div>
                <span className="ed-label" style={{ color: "rgba(255,255,255,0.5)" }}>VERIFIED ELIGIBLE VIEWS</span>
                <div className="mono" style={{ fontWeight: 700, color: "#fff", marginTop: 2 }}>{totalEligibleViews.toLocaleString()}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ed-section">
        <div className="ed-wrap">
          <div className="ed-section-bar">
            <div>
              <span className="ed-label">PORTFOLIO · APPROVED WORK</span>
              <h2>Verified campaign cuts ({approvedWithViews.length})</h2>
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--ink-muted)" }}>
              <ShieldCheck size={15} color="var(--green)" /> Human QA verified on PACLIPS
            </span>
          </div>

          {approvedWithViews.length > 0 ? (
            <div style={{ borderTop: "1px solid var(--rule-strong)" }}>
              {approvedWithViews.map((clip, i) => (
                <div className="ed-lb-row" key={clip.id}>
                  <strong className="mono" style={{ color: "var(--cobalt)" }}>{String(i + 1).padStart(2, "0")}</strong>
                  <div className="ed-lb-user">
                    <strong style={{ display: "block" }}>{clip.campaign.title}</strong>
                    <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                      {clip.campaign.brand.name} · {clip.platform}
                    </span>
                  </div>
                  <span className="mono ed-lb-views">{clip.views.toLocaleString()} views</span>
                  <a
                    href={clip.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ed-text-link ed-lb-amount"
                  >
                    Watch <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: "var(--ink-muted)", fontSize: 15 }}>
              Approved campaign clips will appear here automatically once reviewed by PACLIPS QA.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

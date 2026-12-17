import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Check } from "lucide-react";
import { campaignPoolCents } from "@/lib/campaign-economics";
import { formatPkr } from "@/lib/money";

export type CampaignCardData = {
  id: string;
  slug: string;
  title: string;
  type: "CLIPPING" | "UGC";
  paymentModel?: "CPM" | "FLAT_PER_POST";
  flatAmountCents?: number | null;
  accessType?: "OPEN" | "APPLICATION" | "PRIVATE";
  category: string;
  platforms: readonly string[];
  payPer1kCents: number;
  budgetCents: number;
  targetPrizePoolCents?: number | null;
  entryViewsThreshold?: number | null;
  spentCents: number;
  creatorFeeBps?: number;
  thumbnail?: string | null;
  endsAt: Date | null;
  brand: { name: string; verified: boolean };
  _count?: { members: number };
  referenceUrl?: string;
};

const FALLBACK_PHOTOS = [
  "/images/campaigns/karachi-roast.jpg",
  "/images/campaigns/pulse-audio.jpg",
  "/images/campaigns/campus-drivers.jpg",
  "/images/campaigns/noor-botanicals.jpg",
  "/images/campaigns/velocity-run.jpg",
  "/images/campaigns/finpay-wallet.jpg",
] as const;

function resolveCoverSrc(campaign: CampaignCardData): string {
  const thumb = campaign.thumbnail?.trim();
  if (
    thumb &&
    (thumb.startsWith("https://") || thumb.startsWith("/images/campaigns/"))
  ) {
    return thumb;
  }
  let hash = 0;
  for (let i = 0; i < campaign.slug.length; i++) hash = (hash * 31 + campaign.slug.charCodeAt(i)) >>> 0;
  return FALLBACK_PHOTOS[hash % FALLBACK_PHOTOS.length];
}

function daysLeftLabel(endsAt: Date | null): string | null {
  if (!endsAt) return null;
  const diffDays = Math.ceil((endsAt.getTime() - Date.now()) / 86_400_000);
  if (diffDays <= 0) return "Closing today";
  if (diffDays === 1) return "1 day left";
  if (diffDays <= 30) return `${diffDays}d left`;
  return null;
}

function shortPlatform(platform: string) {
  if (platform === "INSTAGRAM") return "IG";
  if (platform === "YOUTUBE") return "YT";
  return "TT";
}

function creatorFeeLabel(feeBps = 0) {
  const percent = feeBps / 100;
  return `${Number.isInteger(percent) ? percent : percent.toFixed(2)}%`;
}

export function CampaignCard({ campaign }: { campaign: CampaignCardData }) {
  const poolCents = campaignPoolCents(campaign);
  const threshold = campaign.entryViewsThreshold || 20_000;
  const progress = poolCents > 0 ? Math.min(100, Math.round((campaign.spentCents / poolCents) * 100)) : 0;
  const campaignUrl = campaign.referenceUrl ?? `/campaigns/${campaign.slug}`;
  const isReferencePreview = Boolean(campaign.referenceUrl);
  const coverSrc = resolveCoverSrc(campaign);
  const closing = daysLeftLabel(campaign.endsAt);

  return (
    <article className="ed-campaign-card">
      <Link
        href={campaignUrl}
        target={isReferencePreview ? "_blank" : undefined}
        rel={isReferencePreview ? "noreferrer" : undefined}
        className="ed-card-photo"
        aria-label={`View ${campaign.title}`}
      >
        <Image src={coverSrc} alt={`${campaign.title} campaign visual`} width={900} height={675} sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 33vw" unoptimized loading="lazy" />
        <span className={`ed-photo-stamp${campaign.type === "CLIPPING" ? " is-clipping" : ""}`}>
          {campaign.type === "CLIPPING" ? "Clipping" : "UGC"}
        </span>
        {closing && (
          <span className="ed-photo-stamp" style={{ left: "auto", right: 12, background: "rgba(11,14,20,0.85)", color: "#fff" }}>
            {closing}
          </span>
        )}
        <span className="ed-photo-ribbon" aria-hidden="true">
          <span>{formatPkr(poolCents)} POOL</span>
          <span>OPEN BRIEF ↗</span>
        </span>
      </Link>

      <div className="ed-card-content">
        <div className="ed-card-eyebrow">
          <span className="ed-card-brand">
            {campaign.brand.name}
            {campaign.brand.verified && (
              <span className="ed-verified-dot" aria-label="Verified brand">
                <Check size={9} strokeWidth={3} />
              </span>
            )}
          </span>
          <span>{campaign.category}</span>
        </div>

        <h3 className="ed-card-title">
          <Link
            href={campaignUrl}
            target={isReferencePreview ? "_blank" : undefined}
            rel={isReferencePreview ? "noreferrer" : undefined}
          >
            {campaign.title}
          </Link>
        </h3>

        <div className="ed-card-ledger">
          <div>
            <small>Prize pool</small>
            <strong>{formatPkr(poolCents)}</strong>
          </div>
          <div>
            <small>Qualifies at</small>
            <strong>{threshold.toLocaleString("en-US")} views</strong>
          </div>
          <div className="ed-card-fee">
            <small>Creator fee</small>
            <strong>{creatorFeeLabel(campaign.creatorFeeBps)}</strong>
          </div>
        </div>

        <div
          className="ed-pool-hairline"
          role="progressbar"
          aria-label={`${campaign.title} pool allocated`}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span style={{ width: `${Math.max(4, progress)}%` }} />
        </div>

        <div className="ed-card-foot">
          <div className="ed-platform-inline" aria-label="Eligible platforms">
            {campaign.platforms.map((p) => (
              <span key={p}>{shortPlatform(p)}</span>
            ))}
            {(campaign._count?.members ?? 0) >= 10 ? (
              <span>· {campaign._count?.members} joined</span>
            ) : (
              <span>· Open brief</span>
            )}
          </div>
          <Link
            href={campaignUrl}
            target={isReferencePreview ? "_blank" : undefined}
            rel={isReferencePreview ? "noreferrer" : undefined}
            className="ed-text-link"
          >
            Open brief <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

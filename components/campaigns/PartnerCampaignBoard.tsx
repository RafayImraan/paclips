import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export type PartnerCampaignListing = {
  id: string;
  localTitle: string;
  localBrief: string;
  creatorOfferLabel: string;
  creatorOfferText: string;
  platforms: string[];
  poolTotal: string;
  poolRemaining: string;
  poolProgress: number;
};

export function PartnerCampaignCard({ campaign }: { campaign: PartnerCampaignListing }) {
  const href = `/campaigns/${campaign.id}`;
  return (
    <article className="ed-campaign-card">
      <Link href={href} className="ed-card-photo partner-card-visual" aria-label={`View ${campaign.localTitle}`}>
        <span className="ed-photo-stamp is-clipping">CLIPPING</span>
        <span className="partner-card-visual-mark" aria-hidden="true">P</span>
        <span className="ed-photo-ribbon"><span>{campaign.poolTotal} POOL</span><span>OPEN BRIEF ↗</span></span>
      </Link>
      <div className="ed-card-content">
        <div className="ed-card-eyebrow"><span className="ed-card-brand">PACLIPS</span><span>Pakistan creators</span></div>
        <h3 className="ed-card-title"><Link href={href}>{campaign.localTitle}</Link></h3>
        <p className="partner-card-brief">{campaign.localBrief}</p>
        <div className="ed-card-ledger">
          <div><small>Creator reward</small><strong>{campaign.creatorOfferLabel}</strong></div>
          <div><small>Pool remaining</small><strong>{campaign.poolRemaining}</strong></div>
          <div className="ed-card-fee"><small>Eligibility</small><strong>Pakistan</strong></div>
        </div>
        <div className="ed-pool-hairline" role="progressbar" aria-label={`${campaign.poolProgress}% of campaign pool used`} aria-valuenow={campaign.poolProgress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.max(4, campaign.poolProgress)}%` }} /></div>
        <div className="ed-card-foot">
          <div className="ed-platform-inline" aria-label="Eligible platforms">{campaign.platforms.map((platform) => <span key={platform}>{platform}</span>)}</div>
          <Link href={href} className="ed-text-link">Open brief <ArrowUpRight size={14} aria-hidden="true" /></Link>
        </div>
      </div>
    </article>
  );
}

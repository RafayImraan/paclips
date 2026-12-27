import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import styles from "./PartnerCampaignBoard.module.css";

export type PartnerCampaignListing = {
  id: string;
  displayBrand: string;
  localTitle: string;
  localBrief: string;
  creatorOfferLabel: string;
  creatorOfferText: string;
  submissionMode: "PUBLIC_URL" | "CONTENT_REWARDS_DIRECT";
  platforms: string[];
};

export function PartnerCampaignBoard({ campaigns }: { campaigns: PartnerCampaignListing[] }) {
  return (
    <section className={styles.section} aria-labelledby="partner-campaigns-title">
      <div className="ed-wrap">
        <div className={styles.heading}>
          <div>
            <span className="ed-label">VERIFIED FOR PAKISTAN-BASED CREATORS</span>
            <h2 id="partner-campaigns-title">Partner campaigns.</h2>
          </div>
          <p>Only reviewed briefs with a visible creator offer and current source status appear here.</p>
        </div>
        {campaigns.length ? (
          <div className={styles.grid}>
            {campaigns.map((campaign) => (
              <article className={styles.card} key={campaign.id}>
                <div className={styles.cardTop}>
                  <span>{campaign.displayBrand}</span>
                  <span className={styles.tag}>PK CREATOR ELIGIBLE</span>
                </div>
                <h3>{campaign.localTitle}</h3>
                <p className={styles.brief}>{campaign.localBrief}</p>
                <div className={styles.offer}>
                  <small>{campaign.submissionMode === "CONTENT_REWARDS_DIRECT" ? "Source-listed rate" : "Creator reward"}</small>
                  <strong>{campaign.creatorOfferLabel}</strong>
                </div>
                <div className={styles.platforms}>
                  {campaign.platforms.map((platform) => <span key={platform}>{platform}</span>)}
                </div>
                <small style={{ display: "block", marginTop: 10, color: "var(--ink-muted)" }}>{campaign.submissionMode === "CONTENT_REWARDS_DIRECT" ? "Join and submit on Content Rewards" : "Submit your post URL on PACLIPS"}</small>
                <Link className={styles.link} href={`/partner-campaigns/${campaign.id}`}>
                  Read full brief <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <strong>No verified partner briefs are live right now.</strong>
            <span>New or changed campaigns appear after their Pakistan eligibility and creator terms are reviewed.</span>
          </div>
        )}
      </div>
    </section>
  );
}

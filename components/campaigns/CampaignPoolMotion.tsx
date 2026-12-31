import styles from "./CampaignPoolMotion.module.css";

const coins = ["$", "¢", "$", "¢", "$", "¢", "$", "¢"];

export function CampaignPoolMotion({ total, remaining, spentPercent }: { total: string; remaining: string; spentPercent: number }) {
  return (
    <section className={styles.pool} aria-label={`Campaign pool: ${remaining} remaining of ${total}`}>
      <div className={styles.coins} aria-hidden="true">
        {coins.map((coin, index) => <span key={index} style={{ left: `${8 + index * 12}%`, animationDelay: `${-index * 1.35}s`, animationDuration: `${6 + index % 3}s` }}>{coin}</span>)}
      </div>
      <div className={styles.labels}><span>CAMPAIGN POOL</span><strong>{remaining}<small> remaining</small></strong></div>
      <div className={styles.track} role="progressbar" aria-label="Campaign pool used" aria-valuenow={spentPercent} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${spentPercent}%` }} />
      </div>
      <div className={styles.footer}><span>{spentPercent}% used</span><span>{total} total pool</span></div>
    </section>
  );
}

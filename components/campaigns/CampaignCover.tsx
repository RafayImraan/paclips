import { Play } from "lucide-react";

export function CampaignCover({
  brand,
  category,
  type,
}: {
  brand: string;
  category: string;
  type: "CLIPPING" | "UGC";
}) {
  return (
    <div
      className="campaign-cover"
      data-tone={type === "CLIPPING" ? "clipping" : "ugc"}
      role="img"
      aria-label={`${brand} ${category} campaign cover`}
    >
      <div className="campaign-cover-top">
        <span className={`campaign-cover-tag${type === "CLIPPING" ? " is-clipping" : ""}`}>
          {type === "CLIPPING" ? "Clipping" : "UGC"}
        </span>
        <span className="campaign-cover-play" aria-hidden="true">
          <Play size={13} fill="currentColor" />
        </span>
      </div>
      <div className="campaign-cover-bottom">
        <small>{category}</small>
        <strong>{brand}</strong>
      </div>
    </div>
  );
}

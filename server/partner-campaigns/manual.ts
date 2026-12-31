// Imported-campaign creator share: 75% of each cleared source settlement.
// PACLIPS retains the remaining 25% before payment and FX costs.
export const PARTNER_CREATOR_SHARE_BPS = 7_500;

const PLATFORM_ALIASES: Record<string, string> = {
  tt: "tiktok",
  tiktok: "tiktok",
  ig: "instagram",
  instagram: "instagram",
  yt: "youtube",
  youtube: "youtube",
  x: "x",
  twitter: "x",
  fb: "facebook",
  facebook: "facebook",
};

export function contentRewardsCampaignIdFromUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["contentrewards.com", "www.contentrewards.com"].includes(url.hostname.toLowerCase())) return null;
    const match = url.pathname.match(/^\/c\/campaigns\/([^/]+)\/?$/);
    const id = match ? decodeURIComponent(match[1]) : null;
    return id && /^[A-Za-z0-9_-]{3,160}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function manualPartnerPlatforms(raw: string) {
  const values = raw.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (!values.length) return null;
  const mapped = values.map((value) => PLATFORM_ALIASES[value]);
  if (mapped.some((value) => !value)) return null;
  return [...new Set(mapped)].map((platform) => ({ platform }));
}

export function manualPartnerResources(raw: string, campaignId: string) {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > 20) return null;
  const resources: Array<{ id: string; campaign: string; kind: string; type: string; name: string; position: number; url: string }> = [];
  for (const [index, line] of lines.entries()) {
    const divider = line.indexOf("|");
    const name = divider >= 0 ? line.slice(0, divider).trim() : `Campaign resource ${index + 1}`;
    const rawUrl = divider >= 0 ? line.slice(divider + 1).trim() : line;
    try {
      const url = new URL(rawUrl);
      if (url.protocol !== "https:" || !name || rawUrl.length > 2048) return null;
      resources.push({ id: `manual-${index + 1}`, campaign: campaignId, kind: "link", type: "resource", name: name.slice(0, 300), position: index, url: url.toString() });
    } catch {
      return null;
    }
  }
  return resources;
}

export function decimalAmountToMinor(raw: string) {
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(raw.trim())) return null;
  const amount = Number(raw);
  const minor = Math.round(amount * 100);
  return Number.isSafeInteger(minor) && minor >= 0 && minor <= 2_147_483_647 ? minor : null;
}

export function calculatePartnerCreatorShare(receivedMinor: number, shareBps = PARTNER_CREATOR_SHARE_BPS) {
  if (!Number.isSafeInteger(receivedMinor) || receivedMinor < 0) throw new Error("Received amount must be a non-negative integer in minor units.");
  if (!Number.isInteger(shareBps) || shareBps < 0 || shareBps > 10_000) throw new Error("Share basis points must be between zero and ten thousand.");
  return Math.floor(receivedMinor * shareBps / 10_000);
}

import { isPlaceholderEmail } from "@/lib/contact-email";

export const siteConfig = {
  name: "PACLIPS",
  headline: "Clip it. Post it. Get Paid.",
  description: "PACLIPS is a consumer-market distribution platform that connects brands with creators who share short-form campaign content across social platforms. Creators take part in campaigns and earn through eligible views, while brands build visibility, recognition and reach through creator-led distribution.",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@example.com",
  whatsappNumber: "",
  bookingLink: "",
  communityLink: "",
  socialLinks: { instagram: "", tiktok: "", youtube: "" },
  platformFeePercent: 10,
  eligibleViewsThreshold: 20_000,
  minimumPayoutPkr: 1_000,
  maximumPayoutPkr: 80_000,
  payoutProcessingCycle: "Weekly, Fridays (PKT)",
  reviewWindow: "Per campaign brief",
  supportedPlatforms: ["Instagram", "TikTok", "YouTube"],
} as const;

export const hasConfiguredContactEmail = !isPlaceholderEmail(siteConfig.contactEmail);

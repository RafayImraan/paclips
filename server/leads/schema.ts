import { z } from "zod";

function httpsUrl(value: string) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

const optionalHttpsUrl = z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().trim().url().max(500).refine(httpsUrl, "Use a secure https URL.").optional(),
);

const optionalBudgetRange = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .enum([
      "25k-50k",
      "50k-150k",
      "150k-500k",
      "500k-plus",
      "not-sure",
      "under-500k",
      "500k-1m",
      "1m-5m",
      "5m-plus",
    ])
    .optional(),
);

export const brandInquirySchema = z.object({
  brandName: z.string().trim().min(2).max(100),
  website: optionalHttpsUrl,
  socials: z.string().trim().max(2000).optional().default(""),
  contactName: z.string().trim().min(2).max(100),
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  phone: z.string().trim().max(40).optional().default(""),
  budgetRange: optionalBudgetRange,
  goals: z.string().trim().max(700).optional().default(""),
  industry: z.string().trim().max(120).optional().default(""),
  audience: z.string().trim().max(300).optional().default(""),
  platforms: z.string().trim().max(120).optional().default(""),
  message: z.string().trim().min(10).max(2000),
  fax: z.string().max(200).optional().default(""),
});

export type BrandInquiry = z.infer<typeof brandInquirySchema>;

export const generalContactSchema = z.object({
  topic: z.enum(["campaign", "creator", "account", "privacy", "other"]),
  contactName: z.string().trim().min(2).max(100),
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  message: z.string().trim().min(10).max(4000),
  fax: z.string().max(200).optional().default(""),
});

export type GeneralContact = z.infer<typeof generalContactSchema>;

export function inquiryUrls(inquiry: BrandInquiry) {
  const socialUrls = inquiry.socials.split(/[\n,\s]+/).map((value) => value.trim()).filter(Boolean);
  const urls = [inquiry.website, ...socialUrls].filter((value): value is string => Boolean(value));
  if (urls.length > 6) return { success: false as const, urls: [] as string[] };
  if (socialUrls.some((value) => !httpsUrl(value))) return { success: false as const, urls: [] as string[] };
  return { success: true as const, urls: [...new Set(urls)] };
}

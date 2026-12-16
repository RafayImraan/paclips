import { z } from "zod";

const optionalValue = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

const environmentSchema = z.object({
  DATABASE_URL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().url().optional(),
  ),
  AUTH_SECRET: optionalValue,
  NEXT_PUBLIC_SITE_URL: z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), z.string().url().optional()),
  AUTH_GOOGLE_ID: optionalValue,
  AUTH_GOOGLE_SECRET: optionalValue,
  AUTH_RESEND_KEY: optionalValue,
  AUTH_EMAIL_FROM: optionalValue,
  AUTH_TRUST_HOST: z.enum(["true", "false"]).optional(),
  LLM_PROVIDER: z.enum(["mock", "openai-compatible"]).default("mock"),
  LLM_API_KEY: optionalValue,
  LLM_BASE_URL: z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), z.string().url().default("https://api.openai.com/v1")),
  LLM_MODEL: optionalValue,
  ADMIN_ALERT_EMAILS: optionalValue,
  INBOUND_EMAIL_WEBHOOK_SECRET: optionalValue,
  PAYOUT_METHOD_ENCRYPTION_KEY: optionalValue,
  REQUIRE_VERIFIED_SOCIAL: z.enum(["true", "false"]).default("false"),
  AUTO_APPROVE_SUBMISSIONS: z.enum(["true", "false"]).default("false"),
  LEAD_AUTO_EMAIL_ENABLED: z.enum(["true", "false"]).default("false"),
  CAMPAIGN_MAINTENANCE_SECRET: optionalValue,
  LEAD_PROXY_HMAC_SECRET: optionalValue,
  LEAD_SITE_CONTEXT_PROVIDER: z.enum(["mock", "http"]).default("http"),
  PAYMENT_PROVIDER: z.enum(["manual", "stripe"]).default("manual"),
  STRIPE_FUNDING_ENABLED: z.enum(["true", "false"]).default("false"),
  STRIPE_SECRET_KEY: optionalValue,
  VIEW_PROVIDER: z.enum(["manual", "youtube", "apify"]).default("manual"),
  YOUTUBE_DATA_API_KEY: optionalValue,
  APIFY_API_TOKEN: optionalValue,
  APIFY_ACTOR_ID: optionalValue,
  APIFY_URL_FIELD: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]{0,79}$/).default("postUrls"),
  APIFY_VIEWS_FIELD: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_.]{0,119}$/).default("playCount"),
  APIFY_PUBLISHED_AT_FIELD: optionalValue,
  APIFY_MAX_TOTAL_CHARGE_USD: z.coerce.number().positive().max(1).default(0.05),
  APIFY_TIMEOUT_SECONDS: z.coerce.number().int().min(10).max(300).default(60),
  VIEW_SYNC_SECRET: optionalValue,
  AGENT_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).max(600).default(60),
  AGENT_TRUST_PROXY_HEADERS: z.enum(["true", "false"]).default("false"),
  AGENT_SANDBOX_MODE: z.enum(["true", "false"]).default(process.env.NODE_ENV === "production" ? "false" : "true"),
  AGENT_WEBHOOK_DISPATCH_SECRET: optionalValue,
  AGENT_WEBHOOK_ENCRYPTION_KEY: optionalValue,
  AGENT_WEBHOOK_ALLOWED_HOSTS: optionalValue,
});

export const env = environmentSchema.parse(process.env);

import { isPlaceholderDomain, isPlaceholderEmail } from "./contact-email";

const productionRequiredVariables = [
  "DATABASE_URL",
  "AUTH_SECRET",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_CONTACT_EMAIL",
  "PAYOUT_METHOD_ENCRYPTION_KEY",
] as const;

function validProductionUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return false;
    if (isPlaceholderDomain(url.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function validPayoutKey(value: string) {
  try {
    return Buffer.from(value, "base64").length === 32;
  } catch {
    return false;
  }
}

export function missingRequiredEnvironmentVariables(
  variables: Record<string, string | undefined>,
  nodeEnvironment: string | undefined,
) {
  if (nodeEnvironment !== "production") return [];

  const missing: string[] = productionRequiredVariables.filter((name) => !variables[name]?.trim());
  const allowInsecure = variables.ALLOW_INSECURE_LAUNCH_ENV === "true";

  const siteUrl = variables.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl && !validProductionUrl(siteUrl) && !allowInsecure) missing.push("NEXT_PUBLIC_SITE_URL (real https URL)");

  const contactEmail = variables.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  if (contactEmail && isPlaceholderEmail(contactEmail)) {
    missing.push("NEXT_PUBLIC_CONTACT_EMAIL (real monitored address)");
  }

  const payoutKey = variables.PAYOUT_METHOD_ENCRYPTION_KEY?.trim();
  if (payoutKey && !validPayoutKey(payoutKey)) {
    missing.push("PAYOUT_METHOD_ENCRYPTION_KEY (32-byte base64 key)");
  }

  const googleConfigured = Boolean(variables.AUTH_GOOGLE_ID?.trim() && variables.AUTH_GOOGLE_SECRET?.trim());
  const resendConfigured = Boolean(variables.AUTH_RESEND_KEY?.trim());
  if (!googleConfigured && !resendConfigured) {
    missing.push("AUTH_GOOGLE_ID/AUTH_GOOGLE_SECRET or AUTH_RESEND_KEY");
  }
  if (resendConfigured) {
    const sender = variables.AUTH_EMAIL_FROM?.trim();
    if (!sender || /example\.(?:com|org|net)|your-?domain/i.test(sender)) {
      missing.push("AUTH_EMAIL_FROM (verified sender)");
    }
  }

  return missing;
}

export function assertRequiredProductionEnvironment(
  variables: Record<string, string | undefined>,
  nodeEnvironment: string | undefined,
) {
  const missing = missingRequiredEnvironmentVariables(variables, nodeEnvironment);
  if (missing.length > 0) {
    throw new Error(`Missing or invalid production environment variable(s): ${missing.join(", ")}`);
  }
}

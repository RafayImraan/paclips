import { env } from "@/lib/env";
import type { TransactionProvider } from "@/generated/prisma/enums";

export interface FundingProvider {
  readonly key: TransactionProvider;
  readonly enabled: boolean;
  readonly label: string;
  instructions(): string;
}

export const manualFundingProvider: FundingProvider = {
  key: "MANUAL_BANK_TRANSFER",
  enabled: true,
  label: "Manual bank transfer",
  instructions: () => "Submit a funding request to the PACLIPS team. They will share transfer instructions and confirm receipt before the balance or campaign budget changes.",
};

export const stripeFundingProvider: FundingProvider = {
  key: "STRIPE",
  enabled: false,
  label: "Stripe (disabled)",
  instructions: () => "Stripe checkout is not enabled in this build. Choose manual bank transfer or contact the PACLIPS team.",
};

export function getFundingProvider(): FundingProvider {
  if (env.PAYMENT_PROVIDER === "stripe" && env.STRIPE_FUNDING_ENABLED === "true" && env.STRIPE_SECRET_KEY) return stripeFundingProvider;
  return manualFundingProvider;
}

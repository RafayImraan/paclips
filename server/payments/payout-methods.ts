import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

function keyBytes() {
  const key = Buffer.from(env.PAYOUT_METHOD_ENCRYPTION_KEY ?? "", "base64");
  if (key.length !== 32) throw new Error("Payout method encryption is not configured.");
  return key;
}

export function encryptPayoutDetails(details: Record<string, string>) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(details), "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), ciphertext.toString("base64")].join(".");
}

export function decryptPayoutDetails(envelope: string): Record<string, string> {
  const [iv, tag, ciphertext] = envelope.split(".");
  if (!iv || !tag || !ciphertext) throw new Error("Payout method envelope is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  const plain = Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64")), decipher.final()]).toString("utf8");
  const value: unknown = JSON.parse(plain);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Payout method details are invalid.");
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

export const payoutProviders = ["BANK", "JAZZCASH", "EASYPAISA", "PAYONEER", "OTHER"] as const;
export type PayoutProvider = (typeof payoutProviders)[number];

export function payoutMethodLabel(provider: string) {
  return ({ BANK: "Bank transfer", JAZZCASH: "JazzCash", EASYPAISA: "Easypaisa", PAYONEER: "Payoneer", OTHER: "Other" } as Record<string, string>)[provider] ?? provider;
}

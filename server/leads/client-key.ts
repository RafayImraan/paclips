import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { env } from "@/lib/env";

/**
 * Client IP headers are caller-controlled unless a trusted edge proxy signs them.
 * Without a configured signature, rate-limit by normalized email instead.
 */
export function leadRateLimitKey(request: Request, email: string, proxySecret = env.LEAD_PROXY_HMAC_SECRET) {
  const address = request.headers.get("x-paclips-client-ip")?.trim();
  const signature = request.headers.get("x-paclips-client-ip-signature")?.trim().toLowerCase();
  if (proxySecret && address && isIP(address) && signature && /^[a-f0-9]{64}$/.test(signature)) {
    const expected = createHmac("sha256", proxySecret).update(address).digest();
    const provided = Buffer.from(signature, "hex");
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return createHash("sha256").update(`ip:${address}`).digest("hex");
    }
  }
  return createHash("sha256").update(`email:${email.trim().toLowerCase()}`).digest("hex");
}

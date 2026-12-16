import { prisma } from "@/lib/prisma";

const LIMIT = 5;
const WINDOW_MS = 60 * 60 * 1000;
let callsSinceCleanup = 0;

export function isLeadRequestAllowed(requestsInWindow: number) {
  return Number.isSafeInteger(requestsInWindow) && requestsInWindow <= LIMIT;
}

/** PostgreSQL-backed fixed window so limits are shared across app instances and restarts. */
export async function allowLeadRequest(keyHash: string, now = Date.now()) {
  try {
    const current = new Date(now);
    const windowStart = new Date(now - WINDOW_MS);
    const rows = await prisma.$queryRaw<{ requestsInWindow: number }[]>`
      INSERT INTO "LeadRateLimitBucket" ("keyHash", "windowStartedAt", "requestsInWindow")
      VALUES (${keyHash}, ${current}, 1)
      ON CONFLICT ("keyHash") DO UPDATE SET
        "requestsInWindow" = CASE WHEN "LeadRateLimitBucket"."windowStartedAt" < ${windowStart} THEN 1 ELSE "LeadRateLimitBucket"."requestsInWindow" + 1 END,
        "windowStartedAt" = CASE WHEN "LeadRateLimitBucket"."windowStartedAt" < ${windowStart} THEN ${current} ELSE "LeadRateLimitBucket"."windowStartedAt" END
      RETURNING "requestsInWindow"
    `;
    callsSinceCleanup += 1;
    if (callsSinceCleanup >= 100) {
      callsSinceCleanup = 0;
      await prisma.leadRateLimitBucket.deleteMany({ where: { windowStartedAt: { lt: new Date(now - 24 * WINDOW_MS) } } });
    }
    return isLeadRequestAllowed(rows[0]?.requestsInWindow ?? LIMIT + 1);
  } catch {
    // Fail closed if the shared limiter is unavailable.
    return false;
  }
}

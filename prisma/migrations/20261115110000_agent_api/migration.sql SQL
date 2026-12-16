ALTER TYPE "Role" ADD VALUE 'AGENT';
CREATE TYPE "AgentApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED');

CREATE TABLE "AgentApiKey" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "keyPrefix" TEXT NOT NULL,
  "keyHash" TEXT NOT NULL,
  "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "allowedIps" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "sandboxOnly" BOOLEAN NOT NULL DEFAULT true,
  "rateWindowStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "requestsInWindow" INTEGER NOT NULL DEFAULT 0,
  "lastUsedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "rotatedToId" TEXT,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentApiKey_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AgentApiKey_keyHash_key" UNIQUE ("keyHash"),
  CONSTRAINT "AgentApiKey_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "AgentApiKey_revokedAt_expiresAt_idx" ON "AgentApiKey"("revokedAt", "expiresAt");
CREATE INDEX "AgentApiKey_createdById_createdAt_idx" ON "AgentApiKey"("createdById", "createdAt");

CREATE TABLE "AgentControl" (
  "id" TEXT NOT NULL DEFAULT 'global',
  "killSwitch" BOOLEAN NOT NULL DEFAULT false,
  "updatedById" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AgentControl_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AgentApproval" (
  "id" TEXT NOT NULL,
  "apiKeyId" TEXT NOT NULL,
  "actionType" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "input" JSONB NOT NULL,
  "reasoning" TEXT NOT NULL,
  "status" "AgentApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedById" TEXT,
  "reviewNote" TEXT,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMP(3),
  CONSTRAINT "AgentApproval_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AgentApproval_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "AgentApproval_status_createdAt_idx" ON "AgentApproval"("status", "createdAt");
CREATE INDEX "AgentApproval_apiKeyId_createdAt_idx" ON "AgentApproval"("apiKeyId", "createdAt");
CREATE INDEX "AgentApproval_entityType_entityId_idx" ON "AgentApproval"("entityType", "entityId");

CREATE TABLE "AgentNote" (
  "id" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "apiKeyId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AgentNote_entityType_entityId_createdAt_idx" ON "AgentNote"("entityType", "entityId", "createdAt");

CREATE TABLE "AgentArtifact" (
  "id" TEXT NOT NULL,
  "artifactType" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" JSONB NOT NULL,
  "reasoning" TEXT NOT NULL,
  "apiKeyId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentArtifact_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AgentArtifact_artifactType_createdAt_idx" ON "AgentArtifact"("artifactType", "createdAt");

CREATE TABLE "AgentWebhookEndpoint" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "secretCiphertext" TEXT NOT NULL,
  "eventTypes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AgentWebhookEndpoint_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AgentWebhookEndpoint_active_createdAt_idx" ON "AgentWebhookEndpoint"("active", "createdAt");

CREATE TABLE "AgentWebhookDelivery" (
  "id" TEXT NOT NULL,
  "endpointId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deliveredAt" TIMESTAMP(3),
  "lastStatusCode" INTEGER,
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentWebhookDelivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AgentWebhookDelivery_endpointId_fkey" FOREIGN KEY ("endpointId") REFERENCES "AgentWebhookEndpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AgentWebhookDelivery_endpointId_eventId_key" UNIQUE ("endpointId", "eventId")
);
CREATE INDEX "AgentWebhookDelivery_deliveredAt_nextAttemptAt_idx" ON "AgentWebhookDelivery"("deliveredAt", "nextAttemptAt");

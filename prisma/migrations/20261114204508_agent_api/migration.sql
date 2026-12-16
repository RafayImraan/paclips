-- This migration was generated before the table-creation migration was added.
-- Existing databases already have AgentControl here; fresh databases create it
-- in the following agent_api migration, so make this historical adjustment safe.
DO $$
BEGIN
  IF to_regclass('public."AgentControl"') IS NOT NULL THEN
    ALTER TABLE "AgentControl" ALTER COLUMN "updatedAt" DROP DEFAULT;
  END IF;
END $$;

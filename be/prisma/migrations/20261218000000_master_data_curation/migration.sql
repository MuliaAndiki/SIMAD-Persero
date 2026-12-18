-- Kurasi Master Data (Institusi & Keterampilan): Hybrid PENDING Verification + HR Merge
-- Additive & idempotent migration

ALTER TABLE "institutions"
  ADD COLUMN IF NOT EXISTS "verification_status" VARCHAR(30) NOT NULL DEFAULT 'VERIFIED',
  ADD COLUMN IF NOT EXISTS "proposed_by_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "verified_by_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(6);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'institutions_proposed_by_user_id_fkey'
  ) THEN
    ALTER TABLE "institutions"
      ADD CONSTRAINT "institutions_proposed_by_user_id_fkey"
      FOREIGN KEY ("proposed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'institutions_verified_by_user_id_fkey'
  ) THEN
    ALTER TABLE "institutions"
      ADD CONSTRAINT "institutions_verified_by_user_id_fkey"
      FOREIGN KEY ("verified_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "institutions_verification_status_idx" ON "institutions" ("verification_status");
CREATE INDEX IF NOT EXISTS "institutions_proposed_by_user_id_idx" ON "institutions" ("proposed_by_user_id");

ALTER TABLE "skills"
  ADD COLUMN IF NOT EXISTS "verification_status" VARCHAR(30) NOT NULL DEFAULT 'VERIFIED',
  ADD COLUMN IF NOT EXISTS "proposed_by_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "verified_by_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(6);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'skills_proposed_by_user_id_fkey'
  ) THEN
    ALTER TABLE "skills"
      ADD CONSTRAINT "skills_proposed_by_user_id_fkey"
      FOREIGN KEY ("proposed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'skills_verified_by_user_id_fkey'
  ) THEN
    ALTER TABLE "skills"
      ADD CONSTRAINT "skills_verified_by_user_id_fkey"
      FOREIGN KEY ("verified_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "skills_verification_status_idx" ON "skills" ("verification_status");
CREATE INDEX IF NOT EXISTS "skills_proposed_by_user_id_idx" ON "skills" ("proposed_by_user_id");

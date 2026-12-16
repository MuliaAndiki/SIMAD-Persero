-- AlterTable: persist certificate layout & fallback template URL in PostgreSQL
ALTER TABLE "certificate_settings"
  ADD COLUMN IF NOT EXISTS "template_url" TEXT,
  ADD COLUMN IF NOT EXISTS "layout" JSONB;

-- Deduplicate any accidental duplicate global (office_location_id IS NULL) rows before adding partial unique indexes
DELETE FROM "certificate_settings" a
USING "certificate_settings" b
WHERE a."office_location_id" IS NULL
  AND b."office_location_id" IS NULL
  AND a."id" <> b."id"
  AND COALESCE(a."updated_at", a."created_at", TIMESTAMP '1970-01-01')
      <= COALESCE(b."updated_at", b."created_at", TIMESTAMP '1970-01-01')
  AND (
    COALESCE(a."updated_at", a."created_at", TIMESTAMP '1970-01-01')
      < COALESCE(b."updated_at", b."created_at", TIMESTAMP '1970-01-01')
    OR a."id" < b."id"
  );

DELETE FROM "id_card_settings" a
USING "id_card_settings" b
WHERE a."office_location_id" IS NULL
  AND b."office_location_id" IS NULL
  AND a."id" <> b."id"
  AND COALESCE(a."updated_at", a."created_at", TIMESTAMP '1970-01-01')
      <= COALESCE(b."updated_at", b."created_at", TIMESTAMP '1970-01-01')
  AND (
    COALESCE(a."updated_at", a."created_at", TIMESTAMP '1970-01-01')
      < COALESCE(b."updated_at", b."created_at", TIMESTAMP '1970-01-01')
    OR a."id" < b."id"
  );

-- Partial unique index ensuring at most one global (office_location_id IS NULL) row per settings table
CREATE UNIQUE INDEX IF NOT EXISTS "certificate_settings_global_singleton_idx"
  ON "certificate_settings" ((1))
  WHERE "office_location_id" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "id_card_settings_global_singleton_idx"
  ON "id_card_settings" ((1))
  WHERE "office_location_id" IS NULL;

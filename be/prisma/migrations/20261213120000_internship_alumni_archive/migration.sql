-- Archive Alumni Otomatis (60 hari inaktif), Resume Ringkas & Optimisasi Storage
-- Additive & idempotent migration

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "last_active_at" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(6);

CREATE INDEX IF NOT EXISTS "users_last_active_at_idx" ON "users" ("last_active_at");
CREATE INDEX IF NOT EXISTS "users_archived_at_idx" ON "users" ("archived_at");

-- Backfill aktivitas terakhir agar pengguna aktif eksisting terhindar dari salah-hitung masa inaktif
UPDATE "users"
SET "last_active_at" = COALESCE("last_login_at", "updated_at", "created_at")
WHERE "last_active_at" IS NULL;

ALTER TABLE "internships"
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "archive_trigger" VARCHAR(30),
  ADD COLUMN IF NOT EXISTS "archived_attendance_summary" JSONB;

CREATE INDEX IF NOT EXISTS "internships_archived_at_idx" ON "internships" ("archived_at");

UPDATE "internships"
SET "archived_at" = COALESCE("updated_at", NOW()),
    "archive_trigger" = COALESCE("archive_trigger", 'MANUAL_HR')
WHERE "status" = 'ARCHIVED' AND "archived_at" IS NULL;

-- Izinkan pelepasan file surat pengantar lama ketika aplikasi/magang diarsipkan ke resume ringkas
ALTER TABLE "internship_applications"
  ALTER COLUMN "introduction_letter_file_id" DROP NOT NULL;

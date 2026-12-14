-- Retensi 15 hari berkas PDF sertifikat di R2, pengingat H-3, dan keunikan kode verifikasi QR pribadi.
ALTER TABLE "certificates"
  ADD COLUMN IF NOT EXISTS "file_expires_at" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "file_deleted_at" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "expiry_reminder_sent_at" TIMESTAMP(6);

CREATE UNIQUE INDEX IF NOT EXISTS "certificates_verification_token_key"
  ON "certificates"("verification_token");

CREATE INDEX IF NOT EXISTS "certificates_file_expires_at_file_deleted_at_idx"
  ON "certificates"("file_expires_at", "file_deleted_at");

-- Backfill masa retensi 15 hari untuk sertifikat aktif eksisting yang belum memiliki batas simpan.
UPDATE "certificates"
SET "file_expires_at" = "generated_at" + INTERVAL '15 days'
WHERE "file_id" IS NOT NULL
  AND "generated_at" IS NOT NULL
  AND "file_expires_at" IS NULL
  AND "file_deleted_at" IS NULL;

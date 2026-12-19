-- Membuat institution_id & major_id pada intern_profiles nullable (ON DELETE SET NULL)
-- sehingga penghapusan institusi/sekolah tetap menjaga data diri peserta & memicu alur pilih ulang.

ALTER TABLE "intern_profiles"
  ALTER COLUMN "institution_id" DROP NOT NULL,
  ALTER COLUMN "major_id" DROP NOT NULL;

ALTER TABLE "intern_profiles"
  DROP CONSTRAINT IF EXISTS "intern_profiles_institution_id_fkey",
  DROP CONSTRAINT IF EXISTS "intern_profiles_major_id_fkey";

ALTER TABLE "intern_profiles"
  ADD CONSTRAINT "intern_profiles_institution_id_fkey"
    FOREIGN KEY ("institution_id") REFERENCES "institutions"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "intern_profiles_major_id_fkey"
    FOREIGN KEY ("major_id") REFERENCES "institution_majors"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable: iot_devices
CREATE TABLE IF NOT EXISTS "iot_devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "device_code" VARCHAR(50),
    "chip_id" VARCHAR(64),
    "claim_code" VARCHAR(12),
    "provisioning_status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "mode" VARCHAR(20) NOT NULL DEFAULT 'ATTENDANCE',
    "name" VARCHAR(150) NOT NULL,
    "office_location_id" UUID,
    "api_key_hash" VARCHAR(128),
    "api_key_prefix" VARCHAR(24),
    "pending_api_key_token" VARCHAR(255),
    "pending_api_key_expires_at" TIMESTAMP(6),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "firmware_version" VARCHAR(40),
    "ip_address" VARCHAR(100),
    "last_seen_at" TIMESTAMP(6),
    "registered_by" UUID,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(6),

    CONSTRAINT "iot_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable: rfid_cards
CREATE TABLE IF NOT EXISTS "rfid_cards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "uid" VARCHAR(64) NOT NULL,
    "intern_profile_id" UUID,
    "label" VARCHAR(100),
    "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "issued_at" TIMESTAMP(6),
    "revoked_at" TIMESTAMP(6),
    "revoke_reason" TEXT,
    "issued_by" UUID,
    "revoked_by" UUID,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(6),

    CONSTRAINT "rfid_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable: iot_attendance_logs
CREATE TABLE IF NOT EXISTS "iot_attendance_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "device_id" UUID,
    "device_code_raw" VARCHAR(64),
    "rfid_card_id" UUID,
    "internship_id" UUID,
    "attendance_id" UUID,
    "scanned_uid" VARCHAR(64),
    "action" VARCHAR(30) NOT NULL,
    "result" VARCHAR(30) NOT NULL,
    "reason_code" VARCHAR(80),
    "http_status" INTEGER,
    "response_time_ms" INTEGER,
    "ip_address" VARCHAR(100),
    "message" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "iot_attendance_logs_pkey" PRIMARY KEY ("id")
);

-- AlterTable: attendances (Hybrid Attendance GPS / RFID / CORRECTION / MANUAL)
ALTER TABLE "attendances" ADD COLUMN IF NOT EXISTS "check_in_method" VARCHAR(20);
ALTER TABLE "attendances" ADD COLUMN IF NOT EXISTS "check_out_method" VARCHAR(20);
ALTER TABLE "attendances" ADD COLUMN IF NOT EXISTS "check_in_device_id" UUID;
ALTER TABLE "attendances" ADD COLUMN IF NOT EXISTS "check_out_device_id" UUID;

-- Backfill aman data historis attendances (seluruh catatan eksisting berasal dari kanal GPS)
UPDATE "attendances"
SET "check_in_method" = 'GPS'
WHERE "check_in_at" IS NOT NULL AND "check_in_method" IS NULL;

UPDATE "attendances"
SET "check_out_method" = 'GPS'
WHERE "check_out_at" IS NOT NULL AND "check_out_method" IS NULL;

-- CreateIndex: iot_devices
CREATE UNIQUE INDEX IF NOT EXISTS "iot_devices_device_code_key" ON "iot_devices"("device_code");
CREATE UNIQUE INDEX IF NOT EXISTS "iot_devices_chip_id_key" ON "iot_devices"("chip_id");
CREATE INDEX IF NOT EXISTS "iot_devices_office_location_id_idx" ON "iot_devices"("office_location_id");
CREATE INDEX IF NOT EXISTS "iot_devices_provisioning_status_idx" ON "iot_devices"("provisioning_status");
CREATE INDEX IF NOT EXISTS "iot_devices_is_active_idx" ON "iot_devices"("is_active");
CREATE INDEX IF NOT EXISTS "iot_devices_last_seen_at_idx" ON "iot_devices"("last_seen_at");
CREATE INDEX IF NOT EXISTS "iot_devices_deleted_at_idx" ON "iot_devices"("deleted_at");

-- CreateIndex: rfid_cards
CREATE UNIQUE INDEX IF NOT EXISTS "rfid_cards_uid_key" ON "rfid_cards"("uid");
CREATE INDEX IF NOT EXISTS "rfid_cards_intern_profile_id_idx" ON "rfid_cards"("intern_profile_id");
CREATE INDEX IF NOT EXISTS "rfid_cards_status_idx" ON "rfid_cards"("status");
CREATE INDEX IF NOT EXISTS "rfid_cards_intern_profile_id_status_idx" ON "rfid_cards"("intern_profile_id", "status");
CREATE INDEX IF NOT EXISTS "rfid_cards_deleted_at_idx" ON "rfid_cards"("deleted_at");

-- CreateIndex: iot_attendance_logs
CREATE INDEX IF NOT EXISTS "iot_attendance_logs_device_id_created_at_idx" ON "iot_attendance_logs"("device_id", "created_at");
CREATE INDEX IF NOT EXISTS "iot_attendance_logs_rfid_card_id_created_at_idx" ON "iot_attendance_logs"("rfid_card_id", "created_at");
CREATE INDEX IF NOT EXISTS "iot_attendance_logs_internship_id_created_at_idx" ON "iot_attendance_logs"("internship_id", "created_at");
CREATE INDEX IF NOT EXISTS "iot_attendance_logs_attendance_id_idx" ON "iot_attendance_logs"("attendance_id");
CREATE INDEX IF NOT EXISTS "iot_attendance_logs_scanned_uid_created_at_idx" ON "iot_attendance_logs"("scanned_uid", "created_at");
CREATE INDEX IF NOT EXISTS "iot_attendance_logs_result_reason_code_idx" ON "iot_attendance_logs"("result", "reason_code");
CREATE INDEX IF NOT EXISTS "iot_attendance_logs_created_at_idx" ON "iot_attendance_logs"("created_at");

-- CreateIndex: attendances hybrid columns
CREATE INDEX IF NOT EXISTS "attendances_check_in_method_idx" ON "attendances"("check_in_method");
CREATE INDEX IF NOT EXISTS "attendances_check_out_method_idx" ON "attendances"("check_out_method");
CREATE INDEX IF NOT EXISTS "attendances_check_in_device_id_idx" ON "attendances"("check_in_device_id");
CREATE INDEX IF NOT EXISTS "attendances_check_out_device_id_idx" ON "attendances"("check_out_device_id");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'iot_devices_office_location_id_fkey') THEN
        ALTER TABLE "iot_devices" ADD CONSTRAINT "iot_devices_office_location_id_fkey"
            FOREIGN KEY ("office_location_id") REFERENCES "office_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'iot_devices_registered_by_fkey') THEN
        ALTER TABLE "iot_devices" ADD CONSTRAINT "iot_devices_registered_by_fkey"
            FOREIGN KEY ("registered_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfid_cards_intern_profile_id_fkey') THEN
        ALTER TABLE "rfid_cards" ADD CONSTRAINT "rfid_cards_intern_profile_id_fkey"
            FOREIGN KEY ("intern_profile_id") REFERENCES "intern_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfid_cards_issued_by_fkey') THEN
        ALTER TABLE "rfid_cards" ADD CONSTRAINT "rfid_cards_issued_by_fkey"
            FOREIGN KEY ("issued_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rfid_cards_revoked_by_fkey') THEN
        ALTER TABLE "rfid_cards" ADD CONSTRAINT "rfid_cards_revoked_by_fkey"
            FOREIGN KEY ("revoked_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'iot_attendance_logs_device_id_fkey') THEN
        ALTER TABLE "iot_attendance_logs" ADD CONSTRAINT "iot_attendance_logs_device_id_fkey"
            FOREIGN KEY ("device_id") REFERENCES "iot_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'iot_attendance_logs_rfid_card_id_fkey') THEN
        ALTER TABLE "iot_attendance_logs" ADD CONSTRAINT "iot_attendance_logs_rfid_card_id_fkey"
            FOREIGN KEY ("rfid_card_id") REFERENCES "rfid_cards"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'iot_attendance_logs_internship_id_fkey') THEN
        ALTER TABLE "iot_attendance_logs" ADD CONSTRAINT "iot_attendance_logs_internship_id_fkey"
            FOREIGN KEY ("internship_id") REFERENCES "internships"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'iot_attendance_logs_attendance_id_fkey') THEN
        ALTER TABLE "iot_attendance_logs" ADD CONSTRAINT "iot_attendance_logs_attendance_id_fkey"
            FOREIGN KEY ("attendance_id") REFERENCES "attendances"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendances_check_in_device_id_fkey') THEN
        ALTER TABLE "attendances" ADD CONSTRAINT "attendances_check_in_device_id_fkey"
            FOREIGN KEY ("check_in_device_id") REFERENCES "iot_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendances_check_out_device_id_fkey') THEN
        ALTER TABLE "attendances" ADD CONSTRAINT "attendances_check_out_device_id_fkey"
            FOREIGN KEY ("check_out_device_id") REFERENCES "iot_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

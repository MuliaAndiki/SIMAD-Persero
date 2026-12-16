-- CreateTable
CREATE TABLE IF NOT EXISTS "id_card_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "office_location_id" UUID,
    "front_template_file_id" UUID,
    "back_template_file_id" UUID,
    "front_layout" JSONB,
    "back_layout" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "id_card_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "id_card_settings_office_location_id_key" ON "id_card_settings"("office_location_id");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'id_card_settings_office_location_id_fkey'
    ) THEN
        ALTER TABLE "id_card_settings" ADD CONSTRAINT "id_card_settings_office_location_id_fkey"
            FOREIGN KEY ("office_location_id") REFERENCES "office_locations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'id_card_settings_front_template_file_id_fkey'
    ) THEN
        ALTER TABLE "id_card_settings" ADD CONSTRAINT "id_card_settings_front_template_file_id_fkey"
            FOREIGN KEY ("front_template_file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'id_card_settings_back_template_file_id_fkey'
    ) THEN
        ALTER TABLE "id_card_settings" ADD CONSTRAINT "id_card_settings_back_template_file_id_fkey"
            FOREIGN KEY ("back_template_file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

-- CreateTable
CREATE TABLE "guide_feedbacks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "article_slug" VARCHAR(200) NOT NULL,
    "audience" VARCHAR(30) NOT NULL,
    "helpful" BOOLEAN NOT NULL,
    "comment" VARCHAR(500),
    "user_id" UUID,
    "client_hash" VARCHAR(64),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guide_feedbacks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guide_feedbacks_article_slug_audience_idx" ON "guide_feedbacks"("article_slug", "audience");

-- CreateIndex
CREATE INDEX "guide_feedbacks_client_hash_created_at_idx" ON "guide_feedbacks"("client_hash", "created_at");

-- AddForeignKey
ALTER TABLE "guide_feedbacks" ADD CONSTRAINT "guide_feedbacks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

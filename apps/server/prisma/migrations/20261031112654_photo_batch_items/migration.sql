-- CreateTable
CREATE TABLE "photo_batches" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'read',
    "photo_keys" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photo_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "items" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "barcode" TEXT,
    "images" INTEGER[],
    "mfg" TEXT,
    "exp" TEXT,
    "bbf" TEXT,
    "shelf_life" JSONB,
    "unlabeled_dates" TEXT[],
    "reminder_date" DATE,
    "reminder_source" TEXT,
    "raw_text" TEXT NOT NULL,
    "confidence" TEXT NOT NULL,
    "flags" TEXT[],
    "notes" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'draft',
    "snooze_until" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "photo_batches_user_id_idx" ON "photo_batches"("user_id");

-- CreateIndex
CREATE INDEX "items_user_id_status_idx" ON "items"("user_id", "status");

-- CreateIndex
CREATE INDEX "items_batch_id_idx" ON "items"("batch_id");

-- AddForeignKey
ALTER TABLE "photo_batches" ADD CONSTRAINT "photo_batches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items" ADD CONSTRAINT "items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items" ADD CONSTRAINT "items_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "photo_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

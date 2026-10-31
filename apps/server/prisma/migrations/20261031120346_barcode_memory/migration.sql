-- AlterTable
ALTER TABLE "items" ADD COLUMN     "thumb_key" TEXT;

-- AlterTable
ALTER TABLE "photo_batches" ADD COLUMN     "photo_hashes" TEXT[];

-- CreateTable
CREATE TABLE "barcodes" (
    "user_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "thumb_key" TEXT NOT NULL,

    CONSTRAINT "barcodes_pkey" PRIMARY KEY ("user_id","code")
);

-- AddForeignKey
ALTER TABLE "barcodes" ADD CONSTRAINT "barcodes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

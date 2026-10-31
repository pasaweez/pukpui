-- AlterTable
ALTER TABLE "items" ADD COLUMN     "prompt_version" TEXT,
ADD COLUMN     "read_flags" TEXT[] DEFAULT ARRAY[]::TEXT[];

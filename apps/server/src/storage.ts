// Photos live in MinIO (bucket `photos`): originals/<userId>/<batchId>/<imageId>.<ext>, and front thumbnails
// thumbs/<userId>/<itemId>.jpg (barcode memory points at the first saved one) and <itemId>-date.jpg; a lifecycle rule
// (compose.yaml minio-init) expires originals/ after 30 days, never thumbs/.
export const createStorage = (config: {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}) => new Bun.S3Client(config);

export type Storage = Pick<Bun.S3Client, "write" | "list" | "delete" | "file">;

/** Deletes every object under `prefix`, page by page. */
export async function deletePrefix(storage: Storage, prefix: string) {
  let continuationToken: string | undefined;
  do {
    const page = await storage.list({ prefix, continuationToken });
    await Promise.all((page.contents ?? []).map((obj) => storage.delete(obj.key)));
    continuationToken = page.isTruncated ? page.nextContinuationToken : undefined;
  } while (continuationToken);
}

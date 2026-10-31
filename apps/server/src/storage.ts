// Photos live in MinIO (bucket `photos`): originals/<userId>/<batchId>/<imageId>.<ext>; a lifecycle rule expires originals/ after 30 days.
export const createStorage = (o: { endpoint: string; accessKeyId: string; secretAccessKey: string; bucket: string }) =>
  new Bun.S3Client(o);

export type Storage = Pick<Bun.S3Client, "write">;

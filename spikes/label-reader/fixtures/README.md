# Fixtures

One folder per Photo Batch, e.g. `batch-001/`, `batch-002/`. Drop phone photos in as-is (HEIC/JPEG/PNG, any file name). A batch may mix several Items in any order.

Photos are gitignored. Only `expected.draft.json` (Opus draft) and `expected.json` (approved ground truth) are committed. Back up the photos yourself.

The folder name decides the tuning/test split, so never rename a batch once it has ground truth.

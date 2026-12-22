# Fixtures

One folder per Photo Batch, e.g. `batch-001/`, `batch-002/`. Drop phone photos in as-is (HEIC/JPEG/PNG, any file name). A batch may mix several Items in any order.

Photos are gitignored. Only `expected.draft.json` (Opus draft) and `expected.json` (approved ground truth) are committed. The photos live in the owner's personal Google Drive at `My Drive/pukpui/label-reader-fixtures/`, in the same layout. Copy them here when you need them (for example `rsync -a <drive folder>/ fixtures/`), and delete them when you are done. Copy any new batch to Drive.

The folder name decides the tuning/test split, so never rename a batch once it has ground truth.

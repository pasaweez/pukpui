# 02 — Barcodes as hints

**What to build:** Before resizing, each original photo is scanned for barcodes with a library. Found barcodes are sent to Claude as hints tied to image ids, and Claude assigns each barcode to an Item instead of reading digits itself. The printed result shows each Item's barcode.

**Blocked by:** 01 — Read one Photo Batch end to end

**Status:** ready-for-agent

- [ ] Barcodes are read from original-resolution images, never from resized ones
- [ ] Hints are included in the request after the fixed prompt prefix (prompt caching still applies)
- [ ] Each Item's barcode is one of the hinted values or null — never a value the library didn't produce
- [ ] The run log records library results per image, including images where nothing was found

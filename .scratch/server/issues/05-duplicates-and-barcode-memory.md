# 05 — Duplicate photos and barcode memory

**What to build:** Duplicate photos in a Photo Batch are ignored. Barcodes are read by a library, not the AI. When a User buys a product again, a photo of the back alone is enough: the remembered name and front thumbnail are reused.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Exact duplicate photos (same content hash) are dropped before reading
- [ ] Barcodes read with zxing-wasm (as in the spike) and passed to the label reader
- [ ] On save, barcode → product name + front thumbnail (`thumbs/` prefix) is remembered
- [ ] A later Item with a known barcode uses the remembered name and thumbnail
- [ ] Webhook-seam tests cover duplicates and a repeat purchase
- [ ] Live chat check (agent-run, per `conventions.md`): send an already-saved fixture batch again and see the duplicate handling; send a barcode photo of a saved product and see the remembered name

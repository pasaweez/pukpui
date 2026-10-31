# 10 — Delete all my data

**What to build:** The User can ask to delete all their data; after confirming, every row and every stored photo of theirs is gone. Original photos also expire on their own 30 days after upload.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] A typed request shows a confirmation card; nothing is deleted before confirming
- [ ] Confirming deletes the Better Auth user (cascading every row) and all their MinIO objects
- [ ] Bucket lifecycle rule expires `originals/` after 30 days
- [ ] Webhook-seam test: after confirm, no rows remain for that User and the fake storage saw the deletes
- [ ] Live chat check (agent-run, per `conventions.md`): ask to delete all data, confirm, then see the list command return nothing and the photos gone from MinIO

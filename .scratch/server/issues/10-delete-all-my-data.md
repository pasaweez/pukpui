# 10 — Delete all my data

**What to build:** The User can ask to delete all their data; after confirming, every row and every stored photo of theirs is gone. Original photos also expire on their own 30 days after upload.

**Blocked by:** 03

**Status:** ready-for-agent

- [x] A typed request shows a confirmation card; nothing is deleted before confirming — Haiku tool `delete_all_data` (explicit "erase everything" only) → Flex card with `a=delete_all&u=<userId>`; settings and delete share one `confirmCard`.
- [x] Confirming deletes the Better Auth user (cascading every row) and all their MinIO objects — postback checks the User is still linked to this LINE user, deletes everything listed under `originals/<id>/` and `thumbs/<id>/` (paged `list` + `delete`), then `db.user.delete` (existing FK cascades). A stale/foreign tap is a no-op; a later message creates a fresh User, as on follow.
- [x] Bucket lifecycle rule expires `originals/` after 30 days — already in `compose.yaml` minio-init (ticket 03); `mc ilm rule ls` on the dev MinIO shows `originals-30d`, Enabled, 30 days.
- [x] Webhook-seam test: after confirm, no rows remain for that User and the fake storage saw the deletes — also: another User's rows/photos survive, a foreign or repeated tap is a no-op, the next message starts a fresh User.
- [ ] Live chat check (agent-run, per `conventions.md`): ask to delete all data, confirm, then see the list command return nothing and the photos gone from MinIO

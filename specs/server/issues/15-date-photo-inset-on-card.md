# 15 — Date photo inset on the confirmation card

**What to build:** The confirmation card asks the User to check each Item's date, but its hero shows only the product front, so the printed date can't be checked. The hero keeps the front photo and adds the date-panel photo as an inset in the bottom-right quarter; tapping the inset opens the date photo full size.

**Blocked by:** 12, 13

**Status:** ready-for-agent

- [x] The label reader also returns `date_image`: the image id (from the Item's images) where the Reminder Date's printed date is clearest; null if none (prompt v5; optional in `RawItem`)
- [x] A second thumbnail is stored for the date photo (same 1024 px q85 rule, same signed `/api/photos/` URLs, deleted with the User's data) (`thumbs/<userId>/<itemId>-date.jpg`, `items.date_thumb_key`; delete-all clears `thumbs/<userId>/`; also for a remembered barcode)
- [x] Confirmation card hero: a Flex box with the front image and the date image absolutely positioned in the bottom-right quarter (white border/rounded so it reads as an inset); tapping it opens the date photo URL (box `position: absolute`, bottom/end 8px, 45% wide, 2px white border, uri action)
- [x] When the front and date photo are the same image, or there is no date photo, the hero is today's single image (compared with the resolved front, fallback included)
- [x] Reminder cards stay front-only (untouched)
- [x] Webhook-seam tests: hero has the inset with the right photo; same-image and no-date cases; inset tap URL serves the image
- [x] Live chat check (agent-run, per `conventions.md`): a fixture batch with separate front and date photos shows the inset; the date is readable after tapping (batch-006 photos 3-4, fitwin bar: front hero with the date panel inset bottom-right, white rounded border; "ควรบริโภคก่อน 9 ต.ค. 70" matches expected.json; tapping the inset opened the signed /api/photos/ date photo, 091027 readable; one read, $0.0093)

**Later change (developer's request, with ticket 17):** the inset became a side-by-side hero: front photo on the left half, date photo on the right half, equal widths (two 2:3 images, same 4:3 overall); tapping the date half still opens the date photo full size. No separate date photo: the single full-width front, as before.

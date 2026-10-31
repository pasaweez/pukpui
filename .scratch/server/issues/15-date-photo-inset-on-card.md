# 15 — Date photo inset on the confirmation card

**What to build:** The confirmation card asks the User to check each Item's date, but its hero shows only the product front, so the printed date can't be checked. The hero keeps the front photo and adds the date-panel photo as an inset in the bottom-right quarter; tapping the inset opens the date photo full size.

**Blocked by:** 12, 13

**Status:** ready-for-agent

- [ ] The label reader also returns `date_image`: the image id (from the Item's images) where the Reminder Date's printed date is clearest; null if none
- [ ] A second thumbnail is stored for the date photo (same 1024 px q85 rule, same signed `/api/photos/` URLs, deleted with the User's data)
- [ ] Confirmation card hero: a Flex box with the front image and the date image absolutely positioned in the bottom-right quarter (white border/rounded so it reads as an inset); tapping it opens the date photo URL
- [ ] When the front and date photo are the same image, or there is no date photo, the hero is today's single image
- [ ] Reminder cards stay front-only
- [ ] Webhook-seam tests: hero has the inset with the right photo; same-image and no-date cases; inset tap URL serves the image
- [ ] Live chat check (agent-run, per `conventions.md`): a fixture batch with separate front and date photos shows the inset; the date is readable after tapping

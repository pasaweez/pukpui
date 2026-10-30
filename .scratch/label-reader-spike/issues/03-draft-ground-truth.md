# 03 — Draft ground truth with Opus

**What to build:** A command that drafts ground truth for a Photo Batch by reading it with Opus 5.5 at full resolution and high effort, writing a draft file next to the photos. The developer reviews the draft and promotes it to approved ground truth (a separate file). Batches without approved ground truth are listed as pending and skipped by anything that scores.

**Blocked by:** 01 — Read one Photo Batch end to end

**Status:** ready-for-agent

- [ ] Draft and approved ground truth are separate files; the draft is never read as ground truth
- [ ] Ground truth format records, per Item: name, image ids, MFG, EXP, BBF, Shelf Life, Reminder Date
- [ ] Re-running the draft never overwrites approved ground truth
- [ ] A listing shows which batches are pending review vs approved
- [ ] Ground truth files are committed; photos are not

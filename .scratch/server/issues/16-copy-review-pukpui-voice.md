# 16 — Copy review: Pukpui's voice, no AI slop, no emoji

**What to build:** Every reply Pukpui sends reads like Pukpui wrote it: the fluffy friend from the README voice rules, in natural Thai, with no AI-slop phrasing and no emoji. The developer found the current replies stiff in places (word choice, Thai spacing) and dislikes emoji.

**Blocked by:** 13, 14, 15 (they add or change copy)

**Status:** ready-for-agent

- [ ] Voice rule change (developer's decision): no emoji in any reply, button label, alt text or Haiku-generated text. Update the "น้ำเสียงปุกปุย" section in `README.md` to say so (it currently allows one emoji per message)
- [ ] Review all fixed copy in `apps/server/src/copy.ts` with the `/no-ai-slop` skill (edit job), applying the README voice: calls itself "ปุกปุย", endings น้า / จ้า / เอ่ย / ~, interjections เย้! อ๊ะ อุ๊ย งือ, warm words ("จำไว้เลย!", "มาสะกิด", "อย่าง" not "รายการ"), praises on-time use, never blames, never says expired food is still fine
- [ ] Thai spacing and punctuation: a space only between phrases/clauses (not between every word), no space before ~ / ! / ?, no stray spaces around English names, no mixed "..." / "…"; consistent date and count formats
- [ ] Haiku-written text (ask_clarify and any other free text in `line/commands.ts` and `label-reader/shelf-life.ts` if any reaches the User): the system prompt states the voice rules and "no emoji", with 2–3 short good examples; long generic capability lists ("ปุกปุยช่วยได้หลายอย่างเลย เช่น …") replaced by one short, specific question about what the User just said
- [ ] Before/after table of every changed string recorded in the ticket (or a sibling `copy-review.md`), with the slop pattern named for each change
- [ ] A test fails if any copy string or button label contains an emoji (Unicode Extended_Pictographic); webhook tests updated for the new copy
- [ ] Live chat check (agent-run, per `conventions.md`): greeting, one photo batch card, Save all, a typed list, an unclear message; screenshot replies and confirm no emoji and natural Thai

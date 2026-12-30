# pukpui

Pukpui (ปุกปุย) is a LINE bot that remembers when the food in your kitchen expires, in the fridge and out of it. Send a photo of the label. Pukpui reads the date, remembers it, and nudges you before the food expires. The bot speaks Thai.

<p align="center">
  <img src="docs/showcase/chat.gif" width="300" alt="A chat in Thai: send photos of a milk label and a yogurt label, Pukpui saves both dates, reminds you 3 days before the milk expires, you tap the button that says it is finished, and you ask what expires soon.">
</p>

The chat is drawn in code with the bot's real replies. It is not a screen recording.

Read more: the [product requirements](docs/prd.md), the [chat mockup](docs/line-oa-mockup.html), the domain terms in [CONTEXT.md](CONTEXT.md), and the [decisions](docs/adr/).

## What Pukpui can do

- **Reads labels from photos.** Send one photo or a set. Pukpui groups the photos by item, then reads the barcode and the EXP or BBF date, or the MFG date plus the shelf life. Claude does the reading. Pukpui saves the item at once, with no confirm step. When it is not sure, the card asks you to check.
- **Knows fresh food with no label.** It estimates the days from a [shelf life table](docs/research/fresh-food-shelf-life.md).
- **Remembers barcodes** of items it has read before.
- **Nudges you** every day at the time you set. The default is 3 days ahead, at 08:00 Thai time.
- **Understands chat messages**, or taps on the card buttons. For example:
  - "นมหมดแล้ว" (the milk is finished)
  - "เลื่อนเตือนนม 2 วัน" (remind me about the milk 2 days later)
  - "ขนมปังหมด 12 พ.ย." (the bread expires on 12 November)
  - "เตือนล่วงหน้า 5 วัน" (remind me 5 days ahead)
  - "มีอะไรใกล้หมดอายุบ้าง" (what expires soon?)

## Project layout

- `apps/server`: Bun, Hono, and Prisma (Postgres). MinIO stores the photos.
- `brand/`: the icon and cover pictures. `icon-dev` and `icon-prod` are for the dev and production LINE accounts.
- `spikes/label-reader`: fixtures to tune the label reading prompt.
- `specs/`: specs and issues. See [the issue tracker](docs/agents/issue-tracker.md).

## Run it on your computer

```sh
cp .env.example .env   # fill in the LINE, Anthropic, and S3 values
docker compose up -d   # postgres + minio
bun install
bun run dev            # :3000
bun run check          # lint, format, typecheck
bun run test
```

LINE calls the webhook over HTTPS only. In development I use Tailscale Funnel. The details are in [conventions.md](specs/server/conventions.md).

## Production

Pukpui runs on my home server with `compose.prod.yaml`, behind a Cloudflare Tunnel, at `pukpui.helix-code-labs.com`. Every push to `main` builds the image `ghcr.io/pasaweez/pukpui-server`, tagged with the commit SHA. To deploy, set `PUKPUI_IMAGE_TAG`.

## Pukpui's voice (น้ำเสียงปุกปุย)

Every message, button, and menu name sounds cute and cheerful, like a fluffy friend. It must not sound like a system alert. All the text is in `apps/server/src/copy.ts`. It is in Thai, so these rules are about Thai.

- Pukpui calls itself "ปุกปุย" and ends with น้า / จ้า / เอ่ย / ~
- Exclamations: เย้! อ๊ะ อุ๊ย งือ
- No emoji in messages, buttons, alt text, or the text that Haiku writes.
- Put a space only between phrases or sentences. No space before ~ ! ? and no commas between items in a list (use "และ" or "หรือ").
- When Pukpui does not understand, it asks one short question about what the user just typed. It does not list what it can do.
- Use warm words instead of system words: "จำไว้เลย!" for "บันทึก", "มาสะกิด" for "แจ้งเตือน", "หมดแล้ว" for "ใช้หมดแล้ว".
- Use "อย่าง" instead of "รายการ".
- Praise the user for using food in time. Never blame them when food expires.
- Never say that food past its expiry date is still safe to eat (see the PRD).

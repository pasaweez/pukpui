# Monorepo and server conventions

Status: accepted (grilling 2026-10-31). The build spec is `spec.md`.

Decisions from the design session. The LINE bot server is built first. See `docs/adr/0001` and `docs/adr/0002`.

## Repo layout

- **Bun workspaces**, with **Vite+** (`vp`) as the toolchain:
  - lint, format and typecheck: `vp check` (Oxlint, Oxfmt, tsgo)
  - task runner and cache: Vite Task
  - Turborepo is the fallback if `vp` does not work with Bun workspaces. Try an empty workspace first.
  - Result (ticket 01): `vite-plus` works with Bun workspaces. It is a root devDependency, configured in the root `vite.config.ts` (type-aware lint plus typecheck on; `spikes/`, `specs/`, `docs/`, `*.md` and `*.html` ignored). Run `bun run check`.
- Apps:
  - `apps/server` (`@pukpui/server`): the single backend process.
  - `apps/liff` (`@pukpui/liff`): Vite + React.
  - `apps/admin`: later, not built now.
- Packages: `packages/tsconfig` only. No shared packages until a second consumer exists.
- `spikes/` stays outside the workspaces as frozen reference.

## apps/server

- **Framework: Hono.**
  - Routes are chained so `export type AppType` works with `hc<AppType>()`.
  - `apps/liff` imports the type as a type-only devDependency.
  - Inputs are validated with `@hono/zod-validator`.
- **Routes:**
  - `/webhook/line`
  - `/api/auth/*` (Better Auth)
  - `/api/liff/*`
  - `/api/admin/*` comes later.
- **Folders by feature, not by layer.** Start with one file per concern and split when it grows. Tests sit next to the code (`*.test.ts`, run with `bun test`).
  ```
  prisma/schema.prisma
  src/index.ts  env.ts  auth.ts  db.ts  storage.ts
  src/line/  src/liff/  src/label-reader/  src/reminders/
  ```
- **Config:** `src/env.ts` validates every variable with zod at startup and fails fast, naming the variable that is missing.

## Data

- **Postgres** container on a named volume.
  - Result (ticket 02): root `compose.yaml`; `infra/postgres-init.sql` creates `pukpui_test` on first start (tests migrate it and truncate per test). Migrate dev with `bun run --cwd apps/server db:migrate`; the Prisma client is generated to `apps/server/prisma/generated/` (gitignored, `postinstall`).
- **Prisma 7** with `@prisma/adapter-pg`. Schema and client live in `apps/server/prisma/`. Move them to `packages/db` only when a second app needs the DB.
- **Tables:**
  - Better Auth's own: `user`, `session`, `account`, `verification`.
  - `profiles`: `user_id` is both primary key and foreign key to `user.id`, on delete cascade. Holds `role` (`user` or `operator`) and `remind_at`. Created in Better Auth's `user.create.after` hook.
  - Domain tables point `user_id` at `user.id`: items, barcodes, photo_batches, reminders (from the PRD).
- **Photos:** MinIO through `Bun.S3Client`.
  - Bucket `photos`, with prefixes `originals/`, `thumbs/` and `review/` (ticket 18: photos where the date was missed, kept until delete-all).
  - Export review cases to spike fixtures: from `apps/server`, `bun --env-file=../../.env scripts/export-review.ts`. It queries Items whose `read_flags` show a missed date and writes one `spikes/label-reader/fixtures/review-<read date>-<n>/` per Photo Batch (photos `01.jpg`…, gitignored; `expected.draft.json` prefilled with the User's date; `items.json` listing the Item ids, so a rerun skips them). Check the draft and save it as `expected.json` before the spike scores it.
  - A lifecycle rule deletes `originals/` 30 days after upload. The PRD says 30 days after confirmation; the developer accepted this simplification.
  - Deleting a User must also delete their objects, because a DB cascade does not reach MinIO.
  - Result (ticket 03): MinIO no longer publishes images (`minio/minio` and `quay.io/minio/*` are gone), so `compose.yaml` uses Chainguard's daily rebuild `cgr.dev/chainguard/minio`. Root credentials are the `S3_*` values from the root `.env`. The one-off `minio-init` service (`cgr.dev/chainguard/minio-client:latest-dev`, which has a shell) creates the bucket and imports the `originals/` 30-day lifecycle rule; `mc ilm import` replaces the rules, so reruns are safe. Start both with `docker compose up -d minio minio-init`. Keys: `originals/<userId>/<batchId>/<imageId>.<ext>`. `Bun.S3Client` works against it with only `endpoint`, keys and `bucket`.

## Auth

See ADR 0002.

- LIFF calls `authClient.signIn.social({ provider: "line", idToken: { token } })`, then uses the session cookie.
- Scopes: `openid profile` only, no email.
- The LINE Login channel and the Messaging API channel must be under the same LINE provider.

## Label reader

- Copy `read.ts`, `interpret.ts` and `interpret.test.ts` from `spikes/label-reader` into `src/label-reader/`.
- Replace `sips` with `sharp` (1024 px long edge, JPEG q85).
- Drop the spike-only parts: image cache, budget ledger, batch runner.
- Fixed settings: Sonnet 5.5, effort low, `PROMPT_VERSION` v4.
- To check: does LINE always deliver JPEG? If not, HEIC needs handling. Ticket 03: JPEG through the extension; the phone (HEIC) is still unverified, see spec.md.

## Reminders

- An in-process `setInterval` tick runs every minute.
- Each tick finds Users whose `remind_at` (Asia/Bangkok) has passed and who have not been pushed today, then sends one push per User.
- A unique constraint on `(user_id, date)` makes a double push impossible across restarts.
- This assumes a single instance. Add `pg_advisory_lock` if that ever changes.

## Environments

- **dev:**
  - Root `.env`, which Bun loads automatically.
  - Pukpui Dev OA.
  - Tailscale Funnel public URL for the webhook (developer's choice).
  - Run `docker compose up -d postgres minio minio-init`, then start the server from the repo root with `bun run dev` (port 3000, or `PORT`). The server's dev script passes `--env-file=../../.env`, because Bun only auto-loads `.env` from the cwd.
- **prod:** `.env.production` on the home machine, passed in through Compose `env_file`. Pukpui OA.
- **In git:** only `.env.example`.
- **LIFF:** `VITE_LIFF_ID` is set at build time; it is not a secret.

## Live chat check (agent-run)

Each ticket that changes chat behaviour ends with the agent chatting with the dev OA itself, not only through tests.

- Use ego-browser (run `ego-browser skill` first). The developer's LINE account is already signed in to the LINE Chrome extension there. Open the chat with "ปุกปุย [DEV]" (`@147mgygl`) only. Never open, message or change the production OA, which sits under the same LINE account.
- Send text by typing into the chat box. Send photos with `setInputFiles()` on the extension's file input.
- Photos come from `spikes/label-reader/fixtures/batch-*/`. They are HEIC, so convert copies to JPEG in `$TMPDIR` first (`sips -s format jpeg`). Never copy them into the repo. Batches with `expected.json` give the ground truth to compare the card against.
- Read the reply from the chat (snapshot or screenshot) and record what was sent and what came back in the ticket's checklist note.
- The developer's phone check stays as a final sign-off; the agent check comes first so problems are found without the developer.
- How to drive the extension (found in ticket 01):
  - Open `chrome-extension://ophjlpahpchlmihnnnihgmmeilfjmjjc/index.html` in an ego-browser task space; the chat list loads at `#/chats`.
  - The extension's DOM is not reachable by selectors: `page.click('text=...')` fails ("button intercepts pointer events") and `querySelectorAll` finds no textarea or file input. Use screenshots plus `page.mouse.click()` at coordinates.
  - The dev OA chat URL is `#/chats/UGICKm3rr6PkF9QqbuDrGHErZvCDrPB_CbXz9ixH-4mw`; check that the URL ends with this id and the header reads "ปุกปุย [DEV]" before sending.
  - Send text: click the "Enter a message" box (bottom of the chat pane), `page.keyboard.insertText(...)`, then `page.keyboard.press("Enter")`; wait about 5 s and screenshot.
  - Photos (found in ticket 03): the paperclip (about x 416, y 773 in a 1600-wide viewport) calls `window.showOpenFilePicker({ multiple: true })`, not a file input.
    - `waitForFileChooser()` does catch the dialog, but `setFiles` fails ("Either nodeId, backendNodeId or objectId must be specified") because no file input element exists.
    - What works: in `page.evaluate`, replace `window.showOpenFilePicker` with an async function. It returns `{ kind: "file", name, getFile: async () => new File([bytes], name, { type: "image/jpeg" }) }` per photo, with the bytes passed in as base64. Then click the paperclip.
    - The extension sends the photos as albums: image sets of at most 10.
    - Resize the JPEG copies first (`sips -Z 1600`) to keep the payload small.
  - Card buttons (found in ticket 04): postback buttons work with `page.mouse.click()`. The reply does not always appear until the page is reloaded (`page.reload()`).
    - A `datetimepicker` button opens a separate "Choose a date" popup tab (`popup.html`); adopt it from `task.tabs()`. Its Done sends the postback without `params`, so date changes cannot be checked through the extension; use the phone.

## Deployment

See ADR 0001.

- One Dockerfile per app.
- Compose runs server, liff, postgres and minio. The tunnel is the lab host's, not ours.
- `prisma generate` runs at image build time; `prisma migrate deploy` runs before the server starts.
- Images are pinned in the Dockerfile and both Compose files: Postgres and Bun by exact tag, Chainguard MinIO and MinIO client by digest (multi-arch index, so arm64 dev and amd64 prod share the pin). Bump them on purpose, in all three places.
- Result (ticket 11): `apps/server/Dockerfile` (build from the repo root; `bun install --filter @pukpui/server` runs the `prisma generate` postinstall at build; the CMD runs `prisma migrate deploy`, then the server). `compose.prod.yaml` is a separate file with project name `pukpui-prod`, so it never touches the dev stack or its volumes. `--env-file` feeds the `${...}` values (Postgres password, MinIO root keys, `PUKPUI_IMAGE_TAG`), `env_file` passes the same file into the server, and Compose overrides `DATABASE_URL` and `S3_ENDPOINT` with the in-network hosts. `GET /health` is the server's Compose health check.
  - zxing-wasm fetched its `.wasm` from jsDelivr by default; `barcode.ts` now loads the bundled copy, so barcode reading works offline in the container.
- Production runs on the home server `helix-hs-01` in `/srv/apps/pukpui-prod/` (runbook in the owner's private Friday repo): the host holds `compose.prod.yaml` and `.env.production`, never a checkout.
  - `.github/workflows/server-image.yml` builds `linux/amd64` on every push to `main` and pushes `ghcr.io/pasaweez/pukpui-server:<sha>` and `:main`. No deploy step.
  - Deploy: set `PUKPUI_IMAGE_TAG` to a SHA in `.env.production`, then `docker compose -f compose.prod.yaml --env-file .env.production pull` and `... up -d`. Rollback: the previous SHA, same commands.
  - Ingress: the host's remotely managed tunnel routes `pukpui.helix-code-labs.com` `^/(webhook/line$|api/)` to `http://pukpui-server:3000`, everything else 404. Only `server` joins the host's external `proxy` network, under the alias `pukpui-server`; Postgres and MinIO stay on the project network. No published ports.
  - Data lives in bind dirs next to the Compose file (`pgdata/`, `miniodata/`), so the host's restic Backup of `/srv/apps` sees it. `dumps/` is mounted at `/dumps` in Postgres for the nightly `pg_dump -Fc -f /dumps/pukpui.dump` the host runs before the Backup. MinIO runs as UID 65532: `chown 65532:65532 miniodata` before the first start; Postgres chowns `pgdata/` itself.
  - Running the prod definition against the dev OA on the Mac: `docker network create proxy` once, build the image locally (`docker build -f apps/server/Dockerfile -t ghcr.io/pasaweez/pukpui-server:local .`), then `ENV_FILE=.env PUKPUI_IMAGE_TAG=local docker compose -f compose.prod.yaml -f <override publishing server 3001> --env-file .env up -d postgres minio minio-init server`, and point Tailscale Funnel at 3001 (and back to 3000 afterwards). The bind dirs land in the repo root (gitignored).

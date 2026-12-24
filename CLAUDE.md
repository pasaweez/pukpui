## Language

All agent-facing documents must be written in English: `CLAUDE.md`, `CONTEXT.md`, `docs/adr/`, `docs/agents/`, specs and issues under `specs/`, prompts, and code comments. Thai domain terms may appear in parentheses after the English term. End-user copy (LINE messages, LIFF, rich menu, mockup) stays in Thai.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `specs/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Working rules

- **Reuse what exists before adding storage.** Before any new table, file, log or MinIO prefix, read `apps/server/prisma/schema.prisma` and say why a column or query on existing data is not enough. The developer rejected a `case.json` side-store for exactly this.
- **Phone is the real test.** The developer tests on a phone; the LINE Chrome extension can't send date-picker dates, render quick replies or the loading animation, sends uploads as image sets of ≤10, and can't send HEIC. The in-app camera sends photos one at a time. LINE caches images by URL, so never reuse an image URL for different content.
- **Ask about friction, not just specs.** When a flow adds a tap or a confirm step, say so and ask before building it.
- **Copy:** all user-facing Thai lives in `apps/server/src/copy.ts` and follows the README voice section. No emoji anywhere (a test enforces it).
- **Label-reader prompt changes** bump `PROMPT_VERSION`; new date markers go in the marker lists, not in post-processing.

## Server dev runbook

See `specs/server/conventions.md` (Environments, Live chat check). In short:

- Dev server: `bun run dev` on :3000, run detached with `nohup`, log `/tmp/pukpui-dev.log`; `--watch` reloads code, restart only for new env vars or deps.
- Tailscale Funnel points https://<your-tailnet-host>.ts.net at :3000.
- LINE OA: touch only the dev OA `@147mgygl` (https://manager.line.biz/account/@147mgygl). The production OA is under the same login; never open it.
- Checks: `bun run check`, `bun run test` from the repo root.

## Git

- Branch from `main`, open a pull request, and squash merge. Never push to `main`. Merge when the developer asks (e.g. before a deploy).
- Never commit `.env*` (except `.env.example`) or photos.
- Fixture photos for `spikes/label-reader` are not on disk. They live in the owner's personal Google Drive at `My Drive/pukpui/label-reader-fixtures/` (same layout as `fixtures/`). Copy them in only when a task needs them, and delete the local copies when it ends. After `scripts/export-review.ts` adds a batch, copy the new batch to that Drive folder.

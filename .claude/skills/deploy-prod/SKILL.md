---
name: deploy-prod
description: Deploy a pukpui commit to production on helix-hs-01, or roll it back. Use when the developer says "deploy", "deploy to prod", "ship it", "rollback prod", or names a SHA to run in production.
argument-hint: "[sha | rollback]"
---

# Deploy pukpui to production

Production is the `pukpui-prod` Compose stack on `helix-hs-01`, pulling `ghcr.io/pasaweez/pukpui-server:<sha>` built by the `server-image` workflow. The procedure lives in the lab runbook; this skill only adds the pukpui-side checks around it. Don't copy runbook commands into this file — they'd drift.

- Runbook (source of truth): `../../HELIX Code Labs/HELIX Home Server/docs/runbooks/deploy-pukpui.md`
- Home server rules it runs under: `../../HELIX Code Labs/HELIX Home Server/CLAUDE.md` sections 7–9 (dry run, pre-change copy, rollback, `# helix:checked`, journal, no secrets on the command line)

## Steps

1. **Pick the SHA.** Argument if given; otherwise `origin/main` after `git fetch`. `rollback` means the SHA in the latest pukpui journal entry before the current one (or ask).
2. **Check it's pushed and built.** The SHA must be on `origin/main` (never push unless the developer says so in this conversation) and its `server-image` run must be green: `gh run list -R pasaweez/pukpui -w server-image`. If the run is still going, wait for it with `gh run watch <id> --exit-status` in the background, not a sleep loop.
3. **Look at what changes** between the running SHA (`PUKPUI_IMAGE_TAG` on the host) and the new one: `git diff --stat <old>..<new>`. Two things change the procedure:
   - `apps/server/prisma/migrations/` changed → take the fresh dump in runbook step 2 and say a rollback past this deploy needs a DB restore.
   - `compose.prod.yaml` or `.env.example` changed → copy the compose file (runbook step 3); new env keys must be added to `.env.production` on the host and to the lab's `.secrets/pukpui.env`, values via `request_secret` if the developer must supply them.
4. **Tell the developer** old SHA → new SHA, the commit list, and whether migrations or compose changed. Then run the runbook steps 1–6 in order.
5. **Verify.** Smoke test must be all PASS (`tests/smoke/helix-hs-01-tunnel.sh` in the lab repo) and the server log must show `All migrations have been successfully applied` and `pukpui server on :3000` with no errors. The phone is the real test: ask the developer to send one message to the production OA if the change touched chat behaviour.
6. **Journal.** Append to the lab's `docs/journal/<YYYY-MM-DD>-pukpui-prod.md` (create it if the day has none; run the `no-ai-slop` skill first): old and new SHA, pre-change copy path, dump taken or not, smoke result. Commit in the lab repo, Conventional Commits, don't push.

## Never

- Touch the production OA console or chat it through ego-browser. LINE API calls with the production token are fine only for the webhook endpoint.
- Build images on the host or the Mac for production; only CI images run there.
- Deploy a SHA that isn't on `origin/main`.
- SSH from outside the home LAN — it won't connect; say so instead of retrying.

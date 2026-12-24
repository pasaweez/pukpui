---
name: deploy-prod
description: Deploy a pukpui commit to production on helix-hs-01, or roll it back. Use when the developer says "deploy", "deploy to prod", "ship it", "rollback prod", or names a SHA to run in production.
argument-hint: "[sha | rollback]"
---

# Deploy pukpui to production

Production is the `pukpui-prod` Compose stack on `helix-hs-01`, pulling `ghcr.io/pasaweez/pukpui-server:<sha>` built by the `server-image` workflow. The procedure lives in the home server runbook, in the owner's private Friday repo; this skill only adds the pukpui-side checks around it. Don't copy runbook commands into this file — they'd drift.

- Runbook (source of truth): `../../../Friday/wiki/home-server/deploy-pukpui.md`
- Home server rules it runs under: `../../../Friday/wiki/home-server/change-rules.md` (XPipe only, dry run, pre-change copy, rollback, change log, no secrets on the command line)

## Steps

1. **Pick the SHA.** Argument if given; otherwise `origin/main` after `git fetch`. `rollback` means the old SHA of the latest Pukpui line in `../../../Friday/wiki/home-server/changes.md` (or ask).
2. **Check it's pushed and built.** The SHA must be on `origin/main` (never push unless the developer says so in this conversation) and its `server-image` run must be green: `gh run list -R pasaweez/pukpui -w server-image`. If the run is still going, wait for it with `gh run watch <id> --exit-status` in the background, not a sleep loop.
3. **Look at what changes** between the running SHA (`PUKPUI_IMAGE_TAG` on the host) and the new one: `git diff --stat <old>..<new>`. Two things change the procedure:
   - `apps/server/prisma/migrations/` changed → take the fresh dump in runbook step 4 and say a rollback past this deploy needs a DB restore.
   - `compose.prod.yaml` or `.env.example` changed → copy the compose file (runbook step 6); new env keys must be added to `.env.production` on the host and to the local copies the runbook names, values via `request_secret` if the developer must supply them.
4. **Tell the developer** old SHA → new SHA, the commit list, and whether migrations or compose changed. Then run the runbook steps in order.
5. **Verify.** Smoke test must be all PASS (`scripts/home-server/smoke-hs-01.sh` in the Friday repo) and the server log must show `All migrations have been successfully applied` and `pukpui server on :3000` with no errors. The phone is the real test: ask the developer to send one message to the production OA if the change touched chat behaviour.
6. **Log it.** Send the `friday` agent one line for `wiki/home-server/changes.md`: old and new SHA, pre-change copy path, dump taken or not, smoke result.

## Never

- Touch the production OA console or chat it through ego-browser. LINE API calls with the production token are fine only for the webhook endpoint.
- Build images on the host or the Mac for production; only CI images run there.
- Deploy a SHA that isn't on `origin/main`.
- SSH to the host. Use XPipe only.

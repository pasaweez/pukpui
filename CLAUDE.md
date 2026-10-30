## Language

All agent-facing documents must be written in English: `CLAUDE.md`, `CONTEXT.md`, `docs/adr/`, `docs/agents/`, specs and issues under `.scratch/`, prompts, and code comments. Thai domain terms may appear in parentheses after the English term. End-user copy (LINE messages, LIFF, rich menu, mockup) stays in Thai.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

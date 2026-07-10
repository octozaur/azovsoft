# AzovSoft — harness repo constitution

This repo IS the factory. Its checks are production code. Design: ../factory/docs/2026-07-10-harness-design-draft.md (v0.3).

## Non-negotiable rules
- **Exit contract (M-1):** every check exits 0=PASS, 2=FAIL, 3=NOT-EARNED. Absence of evidence is never success.
- **M-3:** a new check does NOT merge without red/green fixtures under `core/checks/fixtures/<name>/` proven by `node core/scripts/run-fixtures.mjs`.
- **M-4:** gate scripts are hash-locked (`azovsoft.lock.json`). After ANY change to `core/checks/**` or `core/scripts/**`: run `npm run lock` in the same commit and reference the approved reason (PD-x / lesson id) in the commit body. Honesty checks have no off-switch.
- **M-9 maker≠checker:** the agent that authored an artifact never reviews/scores it — spawn a fresh reviewer.
- **M-10:** new checks start `tier: experimental` (log-only) → `soft` (warn) → `hard` (block) after ≥2 honest runs with 0 false positives; promotions are recorded in RULES-CHANGELOG.md.
- Human review required for every harness change (Q5). LLM proposes, humans approve, deterministic checks enforce.
- Node ESM (.mjs) only, zero runtime deps. Conventional commits.

## Commands
- `npm test` — schemas + all fixtures + lock.
- `npm run lock` — regenerate lock after core changes.

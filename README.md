# AzovSoft

Universal spec-driven app-factory harness (Claude Code plugin).
Design: ../factory/docs/2026-07-10-harness-design-draft.md (v0.3).

- Exit-code contract for checks: 0=PASS, 2=FAIL, 3=NOT-EARNED.
- Every check ships red/green fixtures (`core/checks/fixtures/<check>/{red,green}`).
- `npm test` — validate schemas, run all fixtures, verify integrity lock.
- `npm run lock` — regenerate azovsoft.lock.json after changing core scripts.
- OpenSpec CLI verified: @fission-ai/openspec@1.6.0 (2026-07-10).

## Decision Deck (M1a)
Every human interaction in the pipeline goes through a deck — never chat.
- Launch: `node core/deck/deck.mjs --deck <dir>` where `<dir>` contains `deck.json` (azovsoft/deck schema).
  Prints `{"url","deck_dir","pid"}`; opens the browser (darwin). Exit: 0=submitted, 3=timeout, 2=invalid.
- Session bridge (files in the deck dir): human clarifications append to `inbox.jsonl`;
  the session answers by appending `{"item_id","text"}` lines to `outbox.jsonl` (pushed live to the browser via SSE);
  Submit writes `decisions/<ts>.json` (azovsoft/decision schema) and the server self-terminates.
- Lifecycle: open → clarifying↻ → submitted → closed.

## Pipeline v1 (M1b)
Skills (invoke in a product repo with the plugin installed):
- `azovsoft:intake` — P0: loop install (G0 auto) + normalize + gap questions → G1 deck
- `azovsoft:plan` — P1: OpenSpec deltas + design + tasks + eval-spec escrow → G2 deck
- `azovsoft:implement` — P2: test-first execution with red/green evidence
- `azovsoft:verify` — P3: escrow verification + trajectory-lite → G3 deck → archive
- `azovsoft:ask` — the deck gate driver used by all of the above
Stack packs: `stacks/garmin/` (verify.sh + acceptance vocabulary). Product marker: `.azovsoft.json`.

## Flywheel (M3)
- `azovsoft:learn` — P4: classify lesson drafts, executable preventions, upstream via diff-deck, M-10 promotions.
- Corrections: the deck footer's «Це не те» button writes runs/corrections.jsonl; open corrections banner every deck; disposition items mandatory on the next deck.
- Registries: core/checks/registry.json (every check declares its M-10 tier) + lessons/index.json validated by check-lessons-valid.
- Ops dashboard: `node core/scripts/ops-dashboard.mjs --product <dir>` → runs/ops.html (gates, lessons, decks, corrections).

## Eval layer (M2)
- Deterministic audits: check-run-valid (run.json vs schema), check-trajectory (red-before-green per task), check-escrow-coverage (every escrow row reaches the G3 deck) — invoked by azovsoft:verify.
- LM judges (fresh context, maker≠checker): agents/judge.md (rubric grading), agents/adversarial-reviewer.md (refute claims), agents/trajectory-auditor.md (process honesty). Rubric template: core/templates/rubric.md.

## Install into Claude Code (local)
In any Claude Code session:
1. `/plugin marketplace add /Users/vladf/effortless_studio/azovsoft`
2. `/plugin install azovsoft@azovsoft-marketplace`
3. Verify: `/plugin` shows azovsoft enabled. (Skills/commands arrive in M1.)

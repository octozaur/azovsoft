# M2 Task 6 Report — Pilot Retro-Validation + Wiring + Tag

Date: 2026-07-11

## Step 1: Retro-Validation — Verbatim Outputs

### check-run-valid
```
(no output)
run-valid exit=0
```
**Finding:** run.json at `/Users/vladf/effortless_studio/tetris/runs/tetris-mvp/run.json` validates cleanly against the azovsoft/run schema.

### check-trajectory
```
FAIL T1: no red evidence and no exception note
FAIL T7: no red evidence and no exception note
tasks: 7, gaps: 2
trajectory exit=2
```
**Finding — T1:** Scaffold task produced only `task-1-green.txt`, no red file and no note. This is a TRUE pilot gap: T1 should have had a red (or an explicit note explaining the smoke-test was trivially green from the start). Lesson candidate: scaffolding tasks must include a minimal failing smoke-test before writing production code, or document via a note why TDD does not apply.

**Finding — T7:** P3-preparation task (screenshots, memory profiling) has no red or note in the evidence dir. TRUE finding: T7 was process-oriented, not code-unit-test-oriented, so no red was captured. Lesson candidate: process tasks (P3-prep, artifact assembly) must carry a note file asserting why unit-red does not apply; the check is correct and was NOT weakened.

Note: `task-5-6-red-note.txt` correctly covers T5 and T6 (range match logic), so those tasks pass.

### check-escrow-coverage
```
FAIL uncovered in deck: NFR-1
escrow rows: 12, uncovered: 1
escrow exit=2
```
**Finding:** NFR-1 (monkeyc-build green) is listed in the escrow but not individually present in the G3 deck (`/Users/vladf/effortless_studio/tetris/runs/decks/g3-tetris-mvp/deck.json`). The pilot G3 deck grouped functional requirements; NFR-1 was bundled under the overall verification result rather than surfaced as a distinct escrow row. This is a TRUE finding demonstrating the check works: every escrow row must map to an explicit deck item — grouping is not sufficient.

## Step 2: Versions + README

- `package.json` → `"version": "0.5.0"`
- `.claude-plugin/plugin.json` → `"version": "0.5.0"`
- `README.md` — M2 eval layer section appended
- `claude plugin validate .` → Validation passed
- `npm run lock` → locked 21 files
- `npm test` → 42 tests pass, 0 fail

## Step 3: Commit + Tag

Committed as: `feat(M2): eval layer wiring — v0.5.0, README, pilot retro-validation`
Tag: `v0.5.0-m2`

## Checks NOT Weakened

All three checks remain unchanged. Findings are recorded as TRUE pilot observations.

---

## M2 Final-Review Wave — Fix Report (2026-07-11, commit 0aeffea)

### Changes Implemented

**I1 — Parser self-audits**

- `check-escrow-coverage.mjs`: row regex updated to `/^\|\s*((?:FR|NFR)-[A-Za-z0-9-]+)\s*(?=\||\s)/` (accepts no-space-before-pipe like `| FR-2|`). Self-audit added: raw distinct IDs in escrow section vs parsed IDs — mismatch → exit 2.
- `check-trajectory.mjs`: task regex updated to `/^- \[[ xX]\] \*\*T(\d+)/` (accepts capital X). Self-audit added: raw `**T\d+` occurrences vs parsed taskNums — mismatch → exit 2.
- New fixtures:
  - `check-escrow-coverage/red-tightpipe/` — `| FR-2|` (no space before pipe) uncovered by deck → exit 2.
  - `check-trajectory/red-capital-x/` — `[X]` tasks with no evidence → exit 2.

**I2 — Prose (partial closes)**

- `skills/plan/SKILL.md` step 8: added sha256 evidence recording instruction after G2 Approve.
- `skills/verify/SKILL.md` 2a: sha256 cross-check point added as 4th bullet; escrow-point updated with "ТОГО САМОГО deck.json" and timestamp/journal language.
- `agents/trajectory-auditor.md`: checklist items (6) eval-spec.md hash and (7) same deck.json timestamp/journal check appended.

**I3 — Judge vacuous pass**

- `agents/judge.md`: artifact-missing rule appended to procedure.

**I4 — Design-fidelity routing**

- `skills/verify/SKILL.md` 3a: design-fidelity bullet appended with Figma-export/vision-comparison path and manual-visual fallback.

**m1 — Exit guards (try/catch)**

- `check-run-valid.mjs`, `check-escrow-coverage.mjs`, `check-trajectory.mjs` all wrapped in top-level try/catch → exit 2 with message on unexpected error.

**m2 — NOTE-EXEMPT printing + hyphen-anchored keyword matching**

- `check-trajectory.mjs`: `NOTE-EXEMPT: T<n> (<file>)` printed for each note exemption.
- Keyword matching changed from bare substring includes to `-red`/`-green`/`-note` (hyphen-prefixed) to avoid false positives.

**m5 — verify SKILL.md heading + stale text removal**

- `## Eval-шар (M2)` → `### Eval-шар (M2)`.
- Stale `(M2 підсилить)` removed from step 3.

**RULES-CHANGELOG**

- Row added: `| 2026-07-11 | escrow+trajectory self-audit, judge artifact rule | tightened | hard | vladf | M2 whole-branch review I1, I3 |`

### Verification

- `node core/scripts/run-fixtures.mjs` → 24 PASS (0 fail), including both new red fixtures.
- `npm run lock && npm test` → 42 tests pass, 0 fail, lock green.

### Commit + Tag

- Commit: `fix(M2): final-review wave — parser self-audits+fixtures, contract hash pinning, judge artifact rule, design-fidelity routing, exit guards` (0aeffea)
- Tag `v0.5.0-m2` moved to 0aeffea.

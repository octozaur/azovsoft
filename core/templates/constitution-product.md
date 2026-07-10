# {{PRODUCT_NAME}} — product constitution (owned by the repo owner)

> AzovSoft never edits this file without human review. Precedence: product > stack > azovsoft core.

## Product
- Stack: {{STACK}}
- What this product is: <one paragraph>
- Hard product rules: <e.g. offline-only, no Communications permission>

## Build & verify
- Build: `<stack build command>`
- Tests: `<stack test command>`
- Full verify: `<stack verify.sh>` (all gates run through it)

## AzovSoft loop (installed by /azovsoft:init)
- Pipeline: P0 Intake+Loop → G0(auto) → G1 → P1 Plan → G2 → P2 Implement → P3 Verify → G3 → P4 Learn.
- All human interaction happens via the Decision Deck (web), never via chat.
- Specs live in `openspec/`; eval-spec declares an acceptance method per requirement from the stack's closed vocabulary.
- Every fix discovered mid-run produces a lesson draft in `memory/lessons/`.

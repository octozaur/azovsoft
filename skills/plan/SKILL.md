---
name: plan
description: P1 of the AzovSoft pipeline — turn an intaken proposal into OpenSpec deltas + design + tasks + eval-spec with acceptance escrow, then run gate G2 (approval deck). Requires azovsoft:intake to have completed for the change.
---

# azovsoft:plan — P1: план + eval-спека → G2

AZOV="${CLAUDE_PLUGIN_ROOT:-/Users/vladf/effortless_studio/azovsoft}"

## Процедура
1. Прочитай proposal.md зміни (з рішеннями G1) і STACK.md стеку (`$AZOV/stacks/<stack>/STACK.md`).
2. **Spec deltas**: `openspec/changes/<change>/specs/<capability>/spec.md` — вимоги з номерами (FR-N) і сценаріями Given/When/Then. Кожна вимога МУСИТЬ бути перевірюваною.
3. **design.md**: архітектурні рішення і трейд-офи (що і чому; альтернативи, які відкинуто).
4. **tasks.md**: декомпозиція під агентів — маленькі таски з Definition of Done = посилання на рядки eval-spec.
5. **eval-spec.md** за шаблоном `$AZOV/core/templates/eval-spec.md`:
   - таблиця escrow: КОЖНА вимога → метод із closed vocabulary СТЕКУ (див. STACK.md; фантомний метод заборонений — якщо механізму нема, вимога переформульовується або метод = manual-visual чесно);
   - конкретні тести (файли/назви) для детермінованого; те, що перевірить людина в G3 — явно позначене;
   - trajectory-очікування: тести спершу (red observed), verify.sh зелений перед комітом, жодних змін gate-скриптів.
   - Для кожної вимоги з методом, що потребує судження (manual-visual частково, якісні NFR), додай рубрику за шаблоном `$AZOV/core/templates/rubric.md` (окремий файл `rubrics/<req>.md` у change-дирі); рубрика — частина контракту G2.
6. Самоперевірка покриття: кожна вимога має рядок escrow; кожен таск веде до вимог. `npx --prefix "$AZOV" openspec validate` якщо доступно.
7. **G2**: deck (mode: approval) — items = розділи плану (proposal / deltas / design / tasks / eval-spec), кожен з options [Approve / Request changes] + поле уточнень. → **azovsoft:ask**.
8. Request changes → внеси правки → повторний G2 (новий deck_id -rev2). Approve всіх секцій → запиши G2 PASS у run.json.
   Після Approve зафіксуй у run.json відбиток контракту: sha256 файлу eval-spec.md (shasum -a 256) у полі evidence запису G2 — P3 звіряє незмінність.

## Вихід
Повний OpenSpec change + eval-spec.md, затверджені людиною; run.json з G2.

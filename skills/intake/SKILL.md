---
name: intake
description: P0 of the AzovSoft pipeline — install the loop into a product repo (loop first), normalize the incoming spec+designs into an OpenSpec change draft, gap-analyze, and run gate G1 (questions deck). Use when starting any new change in a factory-managed product.
---

# azovsoft:intake — P0: прийом + встановлення лупа

AZOV="${CLAUDE_PLUGIN_ROOT:-/Users/vladf/effortless_studio/azovsoft}"

## Вхід
- Тека продукту; сира спека (текст/файли) + дизайни (Figma-експорти / HTML / зображення); назва change-а (kebab-case).

## Процедура
### Loop install (M-8: ДО будь-якого коду)
1. `node "$AZOV/core/checks/check-loop-installed.mjs" --dir <продукт>`:
   - exit 3 → встанови луп: створи `.azovsoft.json` `{"stack":"<стек>"}`; `mkdir -p memory/lessons runs/decks`; якщо НЕМАЄ CLAUDE.md — скопіюй `$AZOV/core/templates/constitution-product.md`, заповни плейсхолдери і ПОКАЖИ людині через ask (deck mode diff) перед комітом — поклади ПОВНИЙ текст запропонованої конституції в body_md item-а; Request changes → внеси правки і повтори deck; конституція належить овнеру; `npx --prefix "$AZOV" openspec init` у продукті (перевір, що openspec/ з'явився).
   - exit 2 → долагодь відсутнє і перезапусти чек.
2. Прогін чека ще раз → мусить бути 0. Прожени також цілісність самого харнесу: `node "$AZOV/core/checks/check-lock.mjs"` — exit 0 обов'язковий; додай "check-lock:0" в evidence запису G0. Запиши **G0** у `runs/<change>/run.json`: {gate:"G0", run_id: <ідентифікатор прогону>, change_id: <change>, result:"PASS", scope_n: <фактична кількість перевірених фактів>, evidence:"check-loop-installed + check-lock:0"} (result = FAIL або NOT_EARNED — якщо не зміг; run_id та change_id обов'язкові за run.schema).

### Normalize + gap
3. Прочитай ВСІ вхідні матеріали. Створи `openspec/changes/<change>/proposal.md` (чернетка: чому, що міняється, скоуп) — за конвенціями openspec (звірся з `npx --prefix "$AZOV" openspec --help` при потребі).
4. Ган-аналіз проти чеклиста (він росте з lessons — читай `$AZOV/lessons/index.json` і `memory/lessons/` продукту): цільові пристрої/платформи? обмеження пам'яті? офлайн/мережа? локалізація? edge-стани даних? що НЕ входить у скоуп? критерії "готово"?
5. Кожну прогалину оформи питанням за шаблоном `$AZOV/core/templates/questions.md` (id Q-<CHANGE>-NNN, blocking чесно: блокує лише те, без чого план буде вгадуванням; решта — з default). change-слаг у id — ВЕЛИКИМИ літерами, бо схема вимагає ^Q-[A-Z0-9-]+$: change add-daily-draw → Q-ADD-DAILY-DRAW-001 або скорочено Q-DRAW-001.

### G1
6. Збери deck (mode: questions, items=питання) → **скіл azovsoft:ask**.
7. Відповіді з decision застосуй у proposal.md (рішення = частина документа, з посиланням на deck_id). Запиши G1 у run.json.

## Вихід
`openspec/changes/<change>/proposal.md` (з рішеннями) + `runs/<change>/run.json` з G0,G1 + встановлений луп.

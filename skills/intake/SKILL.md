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
   - exit 3 → встанови луп: створи `.azovsoft.json` `{"stack":"<стек>"}`; `mkdir -p memory/lessons runs/decks`; якщо НЕМАЄ CLAUDE.md — скопіюй `$AZOV/core/templates/constitution-product.md`, заповни плейсхолдери і ПОКАЖИ людині через ask (deck mode diff) перед комітом — конституція належить овнеру; `npx --prefix "$AZOV" openspec init` у продукті (перевір, що openspec/ з'явився).
   - exit 2 → долагодь відсутнє і перезапусти чек.
2. Прогін чека ще раз → мусить бути 0. Запиши **G0** у `runs/<change>/run.json`: {gate:"G0", result:"PASS", scope_n: 4, evidence:"check-loop-installed"} (NOT-EARNED/FAIL — якщо не зміг).

### Normalize + gap
3. Прочитай ВСІ вхідні матеріали. Створи `openspec/changes/<change>/proposal.md` (чернетка: чому, що міняється, скоуп) — за конвенціями openspec (звірся з `npx openspec --help` при потребі).
4. Ган-аналіз проти чеклиста (він росте з lessons — читай `$AZOV/lessons/index.json` і `memory/lessons/` продукту): цільові пристрої/платформи? обмеження пам'яті? офлайн/мережа? локалізація? edge-стани даних? що НЕ входить у скоуп? критерії "готово"?
5. Кожну прогалину оформи питанням за шаблоном `$AZOV/core/templates/questions.md` (id Q-<CHANGE>-NNN, blocking чесно: блокує лише те, без чого план буде вгадуванням; решта — з default).

### G1
6. Збери deck (mode: questions, items=питання) → **скіл azovsoft:ask**.
7. Відповіді з decision застосуй у proposal.md (рішення = частина документа, з посиланням на deck_id). Запиши G1 у run.json.

## Вихід
`openspec/changes/<change>/proposal.md` (з рішеннями) + `runs/<change>/run.json` з G0,G1 + встановлений луп.

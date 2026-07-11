---
name: verify
description: P3 of the AzovSoft pipeline — run the full verification battery against the eval-spec escrow, assemble the evidence report, and run gate G3 (review deck). Deterministic layer only in M1b (LM-judges arrive in M2).
---

# azovsoft:verify — P3: верифікація → G3

AZOV="${CLAUDE_PLUGIN_ROOT:-/Users/vladf/effortless_studio/azovsoft}"

## Процедура
1. **Повна батарея**: `bash "$AZOV/stacks/<stack>/verify.sh" <продукт>` (типово для всіх цільових пристроїв плану) — запиши exit і лог в evidence/.
2. **Escrow-звірка** (M-2): пройдись по КОЖНОМУ рядку eval-spec: чи існує СВІЖИЙ артефакт його методу?
   - monkeyc-build / run-no-evil → лог verify.sh цього прогону;
   - sim-screenshot → файл скріншота з симулятора у evidence/ (зроби: залий .prg через monkeydo, зніми скрін);
   - manual-visual / device-sideload → позначаються "на G3" — їх приймає людина.
   Вимога без свіжого артефакту = NOT_EARNED (не «мабуть ок»).
### Eval-шар (M2)
2a. Детерміновані аудити ДО деку:
   - `node "$AZOV/core/checks/check-run-valid.mjs" --dir <продукт>` — run.json валідний;
   - `node "$AZOV/core/checks/check-trajectory.mjs" --change <change> --evidence runs/<change>/evidence` — red-перед-green на кожен таск;
   - `node "$AZOV/core/checks/check-escrow-coverage.mjs" --change <change> --deck <G3 deck.json>` — прогін ПІСЛЯ побудови G3-деку і ПЕРЕД його запуском, проти ТОГО САМОГО deck.json, що запускається: кожен рядок escrow має item. Будь-який exit≠0 — виправ або чесно понизь результат гейта.
   - звір sha256 eval-spec.md з відбитком у G2-записі run.json — розбіжність = контракт мінявся після затвердження → стоп, назад у G2.
3a. LM-судді (maker≠checker; свіжий контекст; артефакти, не заяви):
   - для кожної рубрики change-а — агент **judge** (визначення: $AZOV/agents/judge.md) на дешевій моделі (сильна — для T3); вердикти в evidence/judges/;
   - для 1-2 найризиковіших вимог — **adversarial-reviewer** із claim «FR-X задоволена»; refuted=critical/important → назад у P2;
   - **trajectory-auditor** на change (git log + evidence + run.json) — вибірково для T2, ЗАВЖДИ для T3; TRAJECTORY: violations → розслідування перед G3.
   - design-fidelity (якщо у change є референси дизайну — Figma-експорт/HTML/зображення): judge-агент із vision-порівнянням скріншота проти референсу за рубрикою fidelity (layout/кольори/типографіка/стани); без референсів — manual-visual людини в G3, як у пілоті.
   Item-и G3 деку MUST містити id вимог явно (escrow-coverage це форсить) + посилання на вердикти суддів.

3. **Trajectory-lite** (детерміновано): для кожного таска run.json мусить мати red_evidence + green_evidence + verify_exit=0; послідовність комітів відповідає таскам. Порушення → FAIL таска.
4. Сформуй чернетку запису G3: {gate:"G3", result: <за підсумком батареї+escrow>, scope_n: <кількість вимог>, evidence: <шлях до evidence/ і логів>} — результати батареї і escrow-звірки записуються НЕ окремим гейтом, а як evidence всередині запису G3 (run.schema дозволяє лише G0–G3); фінальний result виставляється після deck-у кроку 5.
5. **G3 deck** (mode: review): item на кожну вимогу — context = метод + шлях evidence (+ скріншоти словами описуй чесно), options [Accept / Reject]; окремий item «загальний вердикт» [Ship / Не ship]. → **azovsoft:ask**.
6. Reject-и → назад у P2 (нові таски-фікси) → повторний P3. Всі Accept + Ship → G3 PASS у run.json → `npx --prefix "$AZOV" openspec archive <change>` (deltas вливаються в поточну правдуспек).

## Правило доказовості
- Жодних заглушених виводів на кроках-твердженнях (L-004); кожен артефакт evidence/ згадується з шляхом.

## Вихід
run.json завершений (G0,G1,G2,G3 — three-valued зі scope_n); зміна заархівована; evidence/ повний.

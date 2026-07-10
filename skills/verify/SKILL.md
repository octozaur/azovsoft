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
3. **Trajectory-lite** (детерміновано, M2 підсилить): для кожного таска run.json мусить мати red_evidence + green_evidence + verify_exit=0; послідовність комітів відповідає таскам. Порушення → FAIL таска.
4. Заповни gates у run.json: {gate:"G3-pre", result, scope_n: к-сть вимог, evidence}.
5. **G3 deck** (mode: review): item на кожну вимогу — context = метод + шлях evidence (+ скріншоти словами описуй чесно), options [Accept / Reject]; окремий item «загальний вердикт» [Ship / Не ship]. → **azovsoft:ask**.
6. Reject-и → назад у P2 (нові таски-фікси) → повторний P3. Всі Accept + Ship → G3 PASS у run.json → `npx openspec archive <change>` (deltas вливаються в поточну правдуспек).

## Вихід
run.json завершений (G0,G1,G2,G3 — three-valued зі scope_n); зміна заархівована; evidence/ повний.

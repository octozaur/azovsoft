# Garmin Connect IQ — стек-пак AzovSoft

## Виявлення
Продукт цього стеку: `.azovsoft.json` → `{"stack":"garmin"}`; у корені є `manifest.xml` + `monkey.jungle`.

## Команди (SDK bin у PATH через current-sdk.cfg; ключ ~/.garmin/developer_key.der)
- Білд:    `monkeyc -d <device> -f monkey.jungle -o bin/<App>.prg -y <key> -w -l 3`
- Тести:   збілдити з `--unit-test`, потім `monkeydo bin/<App>.prg <device> -t`
- Симулятор: `connectiq` (запуск), `monkeydo bin/<App>.prg <device>` (залити застосунок)
- Скріншот: симулятор → File > Save Screen Capture (ручний крок або через UI-скрипт — M2)
- Повна перевірка: `stacks/garmin/verify.sh <productDir> [device] [key]`

## Словник acceptance-методів (для eval-spec, M-2 escrow)
| Метод | Що доводить | Механізм |
|---|---|---|
| monkeyc-build | компілюється зі strict typecheck | verify.sh крок 1 |
| run-no-evil | юніт-тести логіки зелені | verify.sh крок 2 |
| sim-screenshot | екран виглядає як задумано | скріншот із симулятора + людське/vision порівняння (G3 deck) |
| device-sideload | працює на залізі | .prg → GARMIN/APPS, ручна перевірка + CIQ_LOG чистий |
| manual-visual | суб'єктивна якість | людина в G3 deck |

## Правила стеку (мінімум; повний гайд — проєкт tarot docs/02)
- typecheck 3 обов'язковий; пам'ять — головний ліміт (watch app 768 KB); reference counting — цикли розривати weak();
- ресурси вантажити в onLayout, звільняти в onHide; Storage/Properties для персистентності; символи ніколи не персистити.

## Пілотні пристрої
`fenix847mm` (основний, SDK встановлено), резерв: `fenix7`.

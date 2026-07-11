import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

const AZOV_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : AZOV_ROOT;
const checksDir = join(root, "core/checks");
if (!existsSync(checksDir)) { console.error("NOT-EARNED: no checks dir"); process.exit(3); }
const regPath = join(checksDir, "registry.json");
if (!existsSync(regPath)) { console.error("FAIL: registry.json absent"); process.exit(2); }
let reg;
try { reg = JSON.parse(readFileSync(regPath, "utf8")); } catch { console.error("FAIL: registry malformed"); process.exit(2); }
if (!Array.isArray(reg)) { console.error("FAIL: registry.json must be an array"); process.exit(2); }
const schema = JSON.parse(readFileSync(join(AZOV_ROOT, "core/schemas/check.schema.json"), "utf8"));
const validate = new Ajv({ allErrors: true }).compile(schema);
let bad = 0;
const nameCounts = {};
for (const e of reg) { if (e && e.name) nameCounts[e.name] = (nameCounts[e.name] || 0) + 1; }
const byName = {};
for (const e of reg) {
  if (!validate(e)) { console.error(`FAIL registry entry ${e && e.name}: ${JSON.stringify(validate.errors)}`); bad++; }
  if (e && e.name && nameCounts[e.name] > 1) { console.error(`FAIL: duplicate registry entry ${e.name}`); bad++; }
  byName[e.name] = e;
}
for (const f of readdirSync(checksDir).filter((x) => x.startsWith("check-") && x.endsWith(".mjs"))) {
  const name = f.replace(".mjs", "");
  if (!byName[name]) { console.error(`FAIL: ${name} has no registry entry (M-10 tier required)`); bad++; }
}
process.exit(bad ? 2 : 0);

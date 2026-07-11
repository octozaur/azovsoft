import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

try {
const AZOV_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";
const runsDir = join(root, "runs");
if (!existsSync(runsDir)) { console.error("NOT-EARNED: no runs dir"); process.exit(3); }
const files = [];
for (const e of readdirSync(runsDir)) {
  const p = join(runsDir, e, "run.json");
  if (statSync(join(runsDir, e), { throwIfNoEntry: false })?.isDirectory() && existsSync(p)) files.push(p);
}
if (files.length === 0) { console.error("NOT-EARNED: no run.json found"); process.exit(3); }
const schema = JSON.parse(readFileSync(join(AZOV_ROOT, "core/schemas/run.schema.json"), "utf8"));
const validate = new Ajv({ allErrors: true }).compile(schema);
let bad = 0;
for (const f of files) {
  let doc;
  try { doc = JSON.parse(readFileSync(f, "utf8")); } catch { console.error(`FAIL ${f}: malformed`); bad++; continue; }
  if (!validate(doc)) { console.error(`FAIL ${f}: ${JSON.stringify(validate.errors)}`); bad++; }
}
process.exit(bad ? 2 : 0);
} catch (e) { console.error("FAIL: unexpected error: " + e.message); process.exit(2); }

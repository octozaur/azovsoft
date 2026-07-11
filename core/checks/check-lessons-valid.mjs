import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

const AZOV_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : AZOV_ROOT;
const idx = join(root, "lessons/index.json");
if (!existsSync(idx)) { console.error("NOT-EARNED: lessons/index.json absent"); process.exit(3); }
let entries;
try { entries = JSON.parse(readFileSync(idx, "utf8")); } catch { console.error("FAIL: index.json malformed"); process.exit(2); }
if (!Array.isArray(entries)) { console.error("FAIL: index.json must be an array"); process.exit(2); }
const schema = JSON.parse(readFileSync(join(AZOV_ROOT, "core/schemas/lesson.schema.json"), "utf8"));
const validate = new Ajv({ allErrors: true }).compile(schema);
let bad = 0;
for (let i = 0; i < entries.length; i++) {
  if (!validate(entries[i])) {
    console.error(`FAIL lesson[${i}] (${entries[i] && entries[i].id}): ${JSON.stringify(validate.errors)}`);
    bad++;
  }
}
process.exit(bad ? 2 : 0);

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

const ajv = new Ajv({ allErrors: true });
const AZOV_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SDIR = `${AZOV_ROOT}/core/schemas`, EDIR = `${AZOV_ROOT}/core/schemas/examples`;
if (!existsSync(SDIR)) { console.error("NOT-EARNED: no schemas"); process.exit(3); }
const schemas = readdirSync(SDIR).filter(f => f.endsWith(".schema.json"));
if (schemas.length === 0) { console.error("NOT-EARNED: zero schemas"); process.exit(3); }
let failed = 0;
for (const s of schemas) {
  const name = s.replace(".schema.json", "");
  let validate;
  try {
    const schemaSrc = JSON.parse(readFileSync(`${SDIR}/${s}`, "utf8"));
    validate = ajv.compile(schemaSrc);
  } catch (e) {
    console.error(`FAIL ${name}: schema error: ${e.message}`);
    failed++;
    continue;
  }
  for (const [suffix, want] of [["valid", true], ["invalid", false]]) {
    const ex = `${EDIR}/${name}.${suffix}.json`;
    if (!existsSync(ex)) { console.error(`FAIL ${name}: missing example ${suffix}`); failed++; continue; }
    let data;
    try {
      data = JSON.parse(readFileSync(ex, "utf8"));
    } catch (e) {
      console.error(`FAIL ${name}.${suffix}: parse error: ${e.message}`);
      failed++;
      continue;
    }
    const got = validate(data);
    const ok = got === want;
    console.log(`${ok ? "PASS" : "FAIL"} ${name}.${suffix} (valid=${got}, want ${want})`);
    if (!ok) failed++;
  }
}
process.exit(failed ? 2 : 0);

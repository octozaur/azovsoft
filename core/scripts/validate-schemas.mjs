import { readdirSync, readFileSync, existsSync } from "node:fs";
import Ajv from "ajv";

const ajv = new Ajv({ allErrors: true });
const SDIR = "core/schemas", EDIR = "core/schemas/examples";
if (!existsSync(SDIR)) { console.error("NOT-EARNED: no schemas"); process.exit(3); }
const schemas = readdirSync(SDIR).filter(f => f.endsWith(".schema.json"));
if (schemas.length === 0) { console.error("NOT-EARNED: zero schemas"); process.exit(3); }
let failed = 0;
for (const s of schemas) {
  const name = s.replace(".schema.json", "");
  const validate = ajv.compile(JSON.parse(readFileSync(`${SDIR}/${s}`, "utf8")));
  for (const [suffix, want] of [["valid", true], ["invalid", false]]) {
    const ex = `${EDIR}/${name}.${suffix}.json`;
    if (!existsSync(ex)) { console.error(`FAIL ${name}: missing example ${suffix}`); failed++; continue; }
    const got = validate(JSON.parse(readFileSync(ex, "utf8")));
    const ok = got === want;
    console.log(`${ok ? "PASS" : "FAIL"} ${name}.${suffix} (valid=${got}, want ${want})`);
    if (!ok) failed++;
  }
}
process.exit(failed ? 2 : 0);

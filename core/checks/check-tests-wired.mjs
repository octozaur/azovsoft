import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";
const testDir = join(root, "core/deck/test");
if (!existsSync(testDir)) { console.error("NOT-EARNED: no test dir"); process.exit(3); }
let script;
try { script = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts.test || ""; }
catch { console.error("FAIL: package.json unreadable"); process.exit(2); }
let bad = 0;
for (const f of readdirSync(testDir).filter((f) => f.endsWith(".test.mjs")))
  if (!script.includes(`core/deck/test/${f}`)) { console.error(`FAIL not wired into npm test: ${f}`); bad++; }
process.exit(bad ? 2 : 0);

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";
const files = [];
(function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (e === "node_modules" || e === ".git") continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith(".json")) files.push(p);
  }
})(root);
if (files.length === 0) { console.error("NOT-EARNED: no .json files found"); process.exit(3); }
let bad = 0;
for (const f of files) {
  try { JSON.parse(readFileSync(f, "utf8")); }
  catch (e) { console.error(`FAIL ${f}: ${e.message}`); bad++; }
}
process.exit(bad ? 2 : 0);

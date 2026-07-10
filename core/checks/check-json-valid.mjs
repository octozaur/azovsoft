import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";

if (!existsSync(root)) { console.error("NOT-EARNED: target dir absent"); process.exit(3); }

const files = [];
(function walk(d) {
  let entries;
  try { entries = readdirSync(d); } catch (e) { return; }
  for (const e of entries) {
    const p = join(d, e);
    if (e === "node_modules" || e === ".git") continue;
    let st;
    try { st = statSync(p); } catch (e) { continue; }
    if (st.isDirectory()) walk(p);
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

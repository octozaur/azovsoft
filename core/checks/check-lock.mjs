import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";
const lockPath = join(root, "azovsoft.lock.json");
if (!existsSync(lockPath)) { console.error("NOT-EARNED: azovsoft.lock.json absent"); process.exit(3); }
const locked = JSON.parse(readFileSync(lockPath, "utf8")).files;
const actual = {};
for (const base of ["core/checks", "core/scripts"]) {
  const abs = join(root, base);
  if (!existsSync(abs)) continue;
  (function walk(d, rel) {
    for (const e of readdirSync(d)) {
      if (e === "fixtures") continue;
      const p = join(d, e), r = `${rel}/${e}`;
      if (statSync(p).isDirectory()) walk(p, r);
      else if (e.endsWith(".mjs")) actual[r] = createHash("sha256").update(readFileSync(p)).digest("hex");
    }
  })(abs, base);
}
let bad = 0;
for (const [f, h] of Object.entries(locked)) {
  if (!actual[f]) { console.error(`FAIL removed: ${f}`); bad++; }
  else if (actual[f] !== h) { console.error(`FAIL modified: ${f}`); bad++; }
}
for (const f of Object.keys(actual)) if (!locked[f]) { console.error(`FAIL unlocked new file: ${f}`); bad++; }
process.exit(bad ? 2 : 0);

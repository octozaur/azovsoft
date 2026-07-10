import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";
const lockPath = join(root, "azovsoft.lock.json");
if (!existsSync(lockPath)) { console.error("NOT-EARNED: azovsoft.lock.json absent"); process.exit(3); }

let locked;
try {
  const raw = JSON.parse(readFileSync(lockPath, "utf8"));
  if (!raw || typeof raw.files !== "object" || Array.isArray(raw.files)) {
    console.error("FAIL: azovsoft.lock.json malformed");
    process.exit(2);
  }
  locked = raw.files;
} catch (e) {
  console.error("FAIL: azovsoft.lock.json malformed");
  process.exit(2);
}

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

// Vacuous-pass fix: both empty is NOT-EARNED
if (Object.keys(locked).length === 0 && Object.keys(actual).length === 0) {
  console.error("NOT-EARNED: nothing locked, nothing verified");
  process.exit(3);
}

let bad = 0;
for (const [f, h] of Object.entries(locked)) {
  if (!actual[f]) { console.error(`FAIL removed: ${f}`); bad++; }
  else if (actual[f] !== h) { console.error(`FAIL modified: ${f}`); bad++; }
}
for (const f of Object.keys(actual)) if (!locked[f]) { console.error(`FAIL unlocked new file: ${f}`); bad++; }
process.exit(bad ? 2 : 0);

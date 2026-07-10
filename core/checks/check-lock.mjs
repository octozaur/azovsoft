import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeHashes } from "../scripts/hashset.mjs";

const AZOV_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : AZOV_ROOT;
const lockPath = join(root, "azovsoft.lock.json");
if (!existsSync(lockPath)) { console.error("NOT-EARNED: azovsoft.lock.json absent"); process.exit(3); }
let locked;
try {
  const raw = JSON.parse(readFileSync(lockPath, "utf8"));
  locked = raw.files;
  if (typeof locked !== "object" || locked === null || Array.isArray(locked)) throw new Error("no files object");
} catch {
  console.error("FAIL: azovsoft.lock.json malformed"); process.exit(2);
}
const actual = computeHashes(root);
if (Object.keys(locked).length === 0 && Object.keys(actual).length === 0) {
  console.error("NOT-EARNED: nothing locked, nothing verified"); process.exit(3);
}
let bad = 0;
for (const [f, h] of Object.entries(locked)) {
  if (!actual[f]) { console.error(`FAIL removed: ${f}`); bad++; }
  else if (actual[f] !== h) { console.error(`FAIL modified: ${f}`); bad++; }
}
for (const f of Object.keys(actual)) if (!locked[f]) { console.error(`FAIL unlocked new file: ${f}`); bad++; }
process.exit(bad ? 2 : 0);

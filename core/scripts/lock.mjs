import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";
const files = {};
for (const base of ["core/checks", "core/scripts"]) {
  const abs = join(root, base);
  if (!existsSync(abs)) continue;
  (function walk(d, rel) {
    for (const e of readdirSync(d)) {
      if (e === "fixtures") continue;
      const p = join(d, e), r = `${rel}/${e}`;
      if (statSync(p).isDirectory()) walk(p, r);
      else if (e.endsWith(".mjs")) files[r] = createHash("sha256").update(readFileSync(p)).digest("hex");
    }
  })(abs, base);
}
writeFileSync(join(root, "azovsoft.lock.json"), JSON.stringify({ files }, null, 2) + "\n");
console.log(`locked ${Object.keys(files).length} files at ${root}`);

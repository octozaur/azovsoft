import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : ".";
const marker = join(root, ".azovsoft.json");
if (!existsSync(marker)) { console.error("NOT-EARNED: .azovsoft.json absent — loop not installed"); process.exit(3); }
let bad = 0;
let cfg;
try { cfg = JSON.parse(readFileSync(marker, "utf8")); } catch { console.error("FAIL: .azovsoft.json malformed"); process.exit(2); }
if (typeof cfg.stack !== "string" || !cfg.stack.trim()) { console.error("FAIL: .azovsoft.json missing stack"); bad++; }
for (const req of ["CLAUDE.md", "openspec", "memory/lessons", "runs"])
  if (!existsSync(join(root, req))) { console.error(`FAIL missing: ${req}`); bad++; }
process.exit(bad ? 2 : 0);

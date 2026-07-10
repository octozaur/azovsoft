import { readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const FIXROOT = "core/checks/fixtures";
const expected = { green: 0, red: 2 };
if (!existsSync(FIXROOT)) { console.error("NOT-EARNED: no fixtures dir"); process.exit(3); }
const checks = readdirSync(FIXROOT, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
if (checks.length === 0) { console.error("NOT-EARNED: zero fixtures"); process.exit(3); }
let failed = 0;
for (const name of checks) {
  const script = join("core/checks", `${name}.mjs`);
  for (const color of ["green", "red"]) {
    const dir = join(FIXROOT, name, color);
    if (!existsSync(dir)) { console.error(`FAIL ${name}/${color}: fixture missing`); failed++; continue; }
    const r = spawnSync("node", [script, "--dir", dir], { encoding: "utf8" });
    const ok = r.status === expected[color];
    console.log(`${ok ? "PASS" : "FAIL"} ${name}/${color} (exit ${r.status}, want ${expected[color]})`);
    if (!ok) failed++;
  }
}
process.exit(failed ? 2 : 0);

import { readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const AZOV_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const FIXROOT = `${AZOV_ROOT}/core/checks/fixtures`;
const CHECKSDIR = `${AZOV_ROOT}/core/checks`;
if (!existsSync(FIXROOT)) { console.error("NOT-EARNED: no fixtures dir"); process.exit(3); }

// Enumerate all check-*.mjs scripts
const allChecks = readdirSync(CHECKSDIR, { withFileTypes: true })
  .filter(d => !d.isDirectory() && d.name.startsWith("check-") && d.name.endsWith(".mjs"))
  .map(d => d.name.replace(/\.mjs$/, ""));

let failed = 0;

// F1a: enforce M-3 — every check script must have a fixtures dir with >= 1 green* and >= 1 red*
for (const name of allChecks) {
  const fixturesDir = join(FIXROOT, name);
  if (!existsSync(fixturesDir)) {
    console.error(`FAIL ${name}: no fixtures (M-3)`);
    failed++;
    continue;
  }
  const entries = readdirSync(fixturesDir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);
  const hasGreen = entries.some(e => e.startsWith("green"));
  const hasRed = entries.some(e => e.startsWith("red"));
  if (!hasGreen || !hasRed) {
    console.error(`FAIL ${name}: no fixtures (M-3)`);
    failed++;
  }
}

// F1b: run fixtures from the fixtures dir, generalized prefix-based exit code
const checks = readdirSync(FIXROOT, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
if (checks.length === 0) { console.error("NOT-EARNED: zero fixtures"); process.exit(3); }
for (const name of checks) {
  const script = join(CHECKSDIR, `${name}.mjs`);
  const fixtureEntries = readdirSync(join(FIXROOT, name), { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);
  for (const entry of fixtureEntries) {
    let want;
    if (entry.startsWith("green")) want = 0;
    else if (entry.startsWith("red")) want = 2;
    else continue; // ignore other entries
    const dir = join(FIXROOT, name, entry);
    const r = spawnSync("node", [script, "--dir", dir], { encoding: "utf8" });
    const ok = r.status === want;
    console.log(`${ok ? "PASS" : "FAIL"} ${name}/${entry} (exit ${r.status}, want ${want})`);
    if (!ok) failed++;
  }
}
process.exit(failed ? 2 : 0);

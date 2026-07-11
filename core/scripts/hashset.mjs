import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

export function computeHashes(root) {
  const files = {};
  for (const base of ["core/checks", "core/scripts", "core/deck"]) {
    const abs = join(root, base);
    if (!existsSync(abs)) continue;
    (function walk(d, rel) {
      for (const e of readdirSync(d)) {
        if (e === "fixtures" || e === "test") continue;
        const p = join(d, e), r = `${rel}/${e}`;
        if (statSync(p).isDirectory()) walk(p, r);
        else if (e.endsWith(".mjs") || e === "template.html") files[r] = sha(p);
      }
    })(abs, base);
  }
  const pkg = join(root, "package.json");
  if (existsSync(pkg)) files["package.json"] = sha(pkg);
  const reg = join(root, "core/checks/registry.json");
  if (existsSync(reg)) files["core/checks/registry.json"] = sha(reg);
  return files;
}

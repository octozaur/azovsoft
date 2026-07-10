import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeHashes } from "./hashset.mjs";

const AZOV_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const dirIdx = process.argv.indexOf("--dir");
const root = dirIdx > -1 ? process.argv[dirIdx + 1] : AZOV_ROOT;
const files = computeHashes(root);
writeFileSync(join(root, "azovsoft.lock.json"), JSON.stringify({ files }, null, 2) + "\n");
console.log(`locked ${Object.keys(files).length} files at ${root}`);

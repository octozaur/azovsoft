import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { DeckStore } from "./store.mjs";
import { createDeckServer } from "./server.mjs";

const arg = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const deckDir = arg("--deck");
const port = Number(arg("--port", 0));
const timeoutMin = Number(arg("--timeout-min", 120));
const noOpen = process.argv.includes("--no-open");

if (!deckDir || !existsSync(join(deckDir, "deck.json"))) {
  console.error("FAIL: --deck dir with deck.json required"); process.exit(2);
}
let store;
try { store = new DeckStore(deckDir); } catch (e) { console.error(`FAIL: ${e.message}`); process.exit(2); }
{
  const d = store.state();
  const validStructure =
    d && typeof d.deck_id === "string" && d.deck_id.length > 0 &&
    typeof d.title === "string" && d.title.length > 0 &&
    typeof d.mode === "string" &&
    Array.isArray(d.items) && d.items.length > 0 &&
    d.items.every(it =>
      it && typeof it.id === "string" && it.id.length > 0 &&
      typeof it.title === "string" && it.title.length > 0 &&
      Array.isArray(it.options) && it.options.length > 0
    );
  if (!validStructure) { console.error("FAIL: deck.json structurally invalid"); process.exit(2); }
}
if (store.isSubmitted()) { console.error("FAIL: deck already submitted"); process.exit(2); }

let close = () => {};
let decisionPath = null;

const timer = setTimeout(() => {
  console.error("NOT-EARNED: deck timed out with no decision");
  store.journal("closed"); close(); process.exit(3);
}, timeoutMin * 60_000);

const created = createDeckServer(store, {
  onSubmitted: (p) => {
    decisionPath = p;
    clearTimeout(timer);
    setTimeout(() => { console.log(JSON.stringify({ decision: decisionPath })); store.journal("closed"); close(); process.exit(0); }, 700);
  }
});
close = created.close;
const server = created.server;
server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${server.address().port}`;
  console.log(JSON.stringify({ url, deck_dir: deckDir, pid: process.pid }));
  store.journal("open");
  if (!noOpen && process.platform === "darwin") spawn("open", [url], { stdio: "ignore", detached: true });
});

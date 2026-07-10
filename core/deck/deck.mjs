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
if (store.isSubmitted()) { console.error("FAIL: deck already submitted"); process.exit(2); }

const timer = setTimeout(() => {
  console.error("NOT-EARNED: deck timed out with no decision");
  close(); process.exit(3);
}, timeoutMin * 60_000);

const { server, close } = createDeckServer(store, {
  onSubmitted: () => { clearTimeout(timer); setTimeout(() => { close(); process.exit(0); }, 700); }
});
server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${server.address().port}`;
  console.log(JSON.stringify({ url, deck_dir: deckDir, pid: process.pid }));
  if (!noOpen && process.platform === "darwin") spawn("open", [url], { stdio: "ignore", detached: true });
});

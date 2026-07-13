import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const TEMPLATE = fileURLToPath(new URL("./template.html", import.meta.url));
const MD_MJS = fileURLToPath(new URL("./md.mjs", import.meta.url));
const TTS_LANG_MJS = fileURLToPath(new URL("./tts-lang.mjs", import.meta.url));

function body(req) {
  return new Promise((res, rej) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => { try { res(b ? JSON.parse(b) : {}); } catch (e) { rej(e); } });
  });
}
const json = (res, code, obj) =>
  res.writeHead(code, { "Content-Type": "application/json" }).end(JSON.stringify(obj));

export function createDeckServer(store, { onSubmitted = () => {}, pollMs = 300 } = {}) {
  const clients = new Set();
  const broadcast = (event, data) => {
    for (const c of clients) c.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const poller = setInterval(() => {
    for (const { item_id, entry } of store.readNewOutbox()) broadcast("clarification", { item_id, entry });
  }, pollMs);

  const server = createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/") {
        const mdSource = existsSync(MD_MJS)
          ? readFileSync(MD_MJS, "utf8").split("\n").filter((l) => !l.startsWith("export {")).join("\n")
          : "";
        const ttsLangSource = existsSync(TTS_LANG_MJS)
          ? readFileSync(TTS_LANG_MJS, "utf8").split("\n").filter((l) => !l.startsWith("export {")).join("\n")
          : "";
        const html = existsSync(TEMPLATE)
          ? readFileSync(TEMPLATE, "utf8")
              .replace("<!--DECK_TITLE-->", store.state().title)
              .replace("/*MD_RENDERER*/", mdSource)
              .replace("/*TTS_LANG*/", ttsLangSource)
          : "<h1>template.html missing</h1>";
        return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html);
      }
      if (req.method === "GET" && req.url === "/api/state") return json(res, 200, { ...store.state(), open_corrections: store.openCorrections() });
      if (req.method === "GET" && req.url === "/api/events") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive"
        });
        res.write("retry: 1000\n\n");
        clients.add(res);
        req.on("close", () => clients.delete(res));
        return;
      }
      if (req.method === "POST" && req.url === "/api/clarify") {
        if (store.isSubmitted()) return json(res, 409, { error: "already submitted" });
        const { item_id, text } = await body(req);
        return json(res, 200, { entry: store.addClarification(item_id, text) });
      }
      if (req.method === "POST" && req.url === "/api/submit") {
        if (store.isSubmitted()) return json(res, 409, { error: "already submitted" });
        const { answers } = await body(req);
        const decision = store.submit(answers);
        broadcast("submitted", { decision });
        json(res, 200, { decision });
        onSubmitted(decision);
        return;
      }
      if (req.method === "POST" && req.url === "/api/annotate") {
        if (store.isSubmitted()) return json(res, 409, { error: "already submitted" });
        const { item_id, annotation } = await body(req);
        const entry = store.addAnnotation(item_id, annotation);
        return json(res, 200, { entry });
      }
      if (req.method === "POST" && req.url === "/api/annotate/delete") {
        if (store.isSubmitted()) return json(res, 409, { error: "already submitted" });
        try {
          const { item_id, annotation_id } = await body(req);
          const removed = store.removeAnnotation(item_id, annotation_id);
          return json(res, 200, { ok: true, removed });
        } catch (e) {
          return json(res, 400, { error: String(e.message || e) });
        }
      }
      if (req.method === "POST" && req.url === "/api/correction") {
        const { text } = await body(req);
        if (!text || !text.trim()) return json(res, 400, { error: "text required" });
        const entry = store.addCorrection(text);
        return json(res, 200, { entry });
      }
      json(res, 404, { error: "not found" });
    } catch (e) {
      json(res, 400, { error: String(e.message || e) });
    }
  });
  const close = () => { clearInterval(poller); for (const c of clients) c.end(); server.close(); };
  return { server, close };
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { detectLang } from "../tts-lang.mjs";

test("cyrillic text → uk", () => assert.equal(detectLang("Це українська"), "uk"));
test("latin text → en", () => assert.equal(detectLang("This is English"), "en"));
test("mixed, cyrillic majority → uk", () => assert.equal(detectLang("Привіт world"), "uk"));
test("mixed, latin majority → en", () => assert.equal(detectLang("Hello there світ"), "en"));
test("no letters → null", () => assert.equal(detectLang("123 — !!! ***"), null));
test("empty → null", () => assert.equal(detectLang(""), null));

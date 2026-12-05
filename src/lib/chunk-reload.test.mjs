/**
 * When the error page reloads by itself. Run: node --experimental-strip-types src/lib/chunk-reload.test.mjs
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "./console-ui.mjs";
import { RELOAD_WINDOW_MS, isChunkLoadError, readReloadAt, shouldAutoReload } from "./chunk-reload.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "Error Recovery Suite",
  file: "src/lib/chunk-reload.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);

const named = (name, message = "") => Object.assign(new Error(message), { name });

qa.suite("Spotting a stale-code error");

t("webpack's ChunkLoadError, by name", () => {
  // The crash after the #46 deploy: a chunk download timed out.
  assert.equal(isChunkLoadError(named("ChunkLoadError", "Loading chunk 4523 failed.")), true);
});

t("the same failure by message, whatever the name", () => {
  assert.equal(isChunkLoadError(new Error("Loading chunk 4523 failed.\n(timeout: https://x/_next/static/chunks/4523.js)")), true);
  assert.equal(isChunkLoadError(new Error("Loading CSS chunk 812 failed.")), true);
});

t("a dynamic import that failed, in each browser's words", () => {
  for (const message of [
    "Failed to fetch dynamically imported module: https://x/a.js", // Chrome
    "error loading dynamically imported module", // Firefox
    "Importing a module script failed.", // Safari
  ]) {
    assert.equal(isChunkLoadError(new TypeError(message)), true, message);
  }
});

t("an ordinary bug is not one", () => {
  assert.equal(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'id')")), false);
  assert.equal(isChunkLoadError(new Error("Could not read stat_events [42501]: permission denied")), false);
});

t("things that are not errors are not one", () => {
  for (const v of [null, undefined, "Loading chunk 1 failed.", 42, {}]) {
    assert.equal(isChunkLoadError(v), false, String(v));
  }
});

qa.suite("Reloading by itself, once");

const chunk = named("ChunkLoadError", "Loading chunk 1 failed.");
const now = 1_800_000_000_000;

t("a stale-code error reloads when the page has not just reloaded", () => {
  assert.equal(shouldAutoReload(chunk, null, now), true);
});

t("not again within the window: a file that is truly gone must not loop", () => {
  assert.equal(RELOAD_WINDOW_MS, 60_000);
  assert.equal(shouldAutoReload(chunk, now - 10_000, now), false);
  assert.equal(shouldAutoReload(chunk, now - RELOAD_WINDOW_MS, now), false);
});

t("again once the window has passed: a later deploy gets its own reload", () => {
  assert.equal(shouldAutoReload(chunk, now - RELOAD_WINDOW_MS - 1, now), true);
});

t("an ordinary bug never reloads by itself", () => {
  assert.equal(shouldAutoReload(new TypeError("boom"), null, now), false);
});

t("the remembered time is read defensively", () => {
  assert.equal(readReloadAt(null), null);
  assert.equal(readReloadAt(""), null);
  assert.equal(readReloadAt("not a number"), null);
  assert.equal(readReloadAt("-5"), null);
  assert.equal(readReloadAt(String(now)), now);
});

qa.finish();

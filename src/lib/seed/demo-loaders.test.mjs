/**
 * Where League Setup offers the old demo loaders. Run: node --experimental-strip-types src/lib/seed/demo-loaders.test.mjs
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "../console-ui.mjs";
import { demoLoadersShown } from "./demo-loaders.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "Demo Loader Suite",
  file: "src/lib/seed/demo-loaders.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);

qa.suite("Old demo loaders");

t("they show in local test mode", () => {
  assert.equal(demoLoadersShown("local"), true);
});

t("they never show against the live database, whatever its state", () => {
  // On the live site the U21 loader could delete same-named Season 5 teams,
  // and the PVL 2025 loader would add old clubs beside them.
  for (const status of ["connecting", "synced", "syncing", "offline", "error"]) {
    assert.equal(demoLoadersShown(status), false, status);
  }
});

qa.finish();

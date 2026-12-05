/**
 * Headline letters grouped by word. Run: node --experimental-strip-types src/lib/char-reveal.test.mjs
 * No test framework — tiny asserts, zero deps. Presentation lives in console-ui.mjs.
 */
import assert from "node:assert/strict";
import { createRunner } from "./console-ui.mjs";
import { revealWords } from "./char-reveal.ts";

const qa = createRunner({
  title: "VOLLEYTICS QA AGENT",
  subtitle: "Headline Suite",
  file: "src/lib/char-reveal.test.mjs",
});
const t = (name, fn) => qa.test(name, fn);
const words = (text) => revealWords(text).map((w) => w.map((c) => c.ch).join(""));

qa.suite("Words stay whole");

t("a long word is one unit, so a line can't break inside it", () => {
  // The homepage hero read "PRIME VOLLEYBA / LL / LEAGUE": every letter was
  // its own inline-block, so the browser wrapped between any two letters.
  assert.deepEqual(words("PRIME VOLLEYBALL"), ["PRIME", "VOLLEYBALL"]);
});

t("the letter stagger runs on across words, spaces not counted", () => {
  const indices = revealWords("PRIME VOLLEYBALL").flat().map((c) => c.i);
  assert.deepEqual(indices, Array.from({ length: 15 }, (_, k) => k));
});

t("stray spaces make no empty words", () => {
  assert.deepEqual(words("  LEAGUE  "), ["LEAGUE"]);
  assert.deepEqual(words("Prime  Volleyball"), ["Prime", "Volleyball"]);
  assert.deepEqual(revealWords(""), []);
});

qa.finish();

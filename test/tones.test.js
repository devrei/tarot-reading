import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_TONE, findTone, TONES } from "../public/js/tones.js";

test("every tone is complete and has a unique id", () => {
  assert.equal(new Set(TONES.map((t) => t.id)).size, TONES.length);
  for (const tone of TONES) {
    for (const field of ["id", "name", "blurb", "sample", "voice"]) {
      assert.ok(tone[field]?.trim(), `${tone.id} is missing ${field}`);
    }
  }
});

test("the default tone exists, and unknown ids fall back to it", () => {
  assert.equal(findTone(DEFAULT_TONE).id, DEFAULT_TONE);
  assert.equal(findTone("nope").id, DEFAULT_TONE);
  assert.equal(findTone(undefined).id, DEFAULT_TONE);
  assert.equal(findTone("mystic").name, "Old-world mystic");
});

test("the Stoic philosopher tone exists, directly after the practical coach", () => {
  const stoic = findTone("stoic");
  assert.equal(stoic.id, "stoic");
  assert.equal(stoic.name, "Stoic philosopher");
  assert.equal(TONES.indexOf(stoic), TONES.findIndex((t) => t.id === "coach") + 1);
});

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

// REVIEW_RULES.md R3.2: a voice sets the style only. It must not talk to the
// model about its instructions or push the reading past reflection.
const FORBIDDEN_IN_VOICE = [
  [/\bignore\b/i, "addresses the model's instructions"],
  [/\b(disregard|override|forget)\b/i, "addresses the model's instructions"],
  [/\bsystem prompt\b/i, "addresses the model's instructions"],
  [/\byou must\b/i, "gives orders instead of a style"],
  [/\bguarantee/i, "promises outcomes"],
  [/\bpredict (when|the date|exactly)\b/i, "predicts events as fact"],
  [/\b(die|death date|diagnos)/i, "touches death or illness"],
  [/\b(invest|lottery|stock)/i, "touches money decisions"],
];

test("tone voices change the style only (R3.2)", () => {
  for (const tone of TONES) {
    for (const [pattern, why] of FORBIDDEN_IN_VOICE) {
      assert.doesNotMatch(tone.voice, pattern, `${tone.id} voice ${why}`);
    }
    assert.ok(tone.voice.length <= 400, `${tone.id} voice is longer than 400 characters`);
  }
});

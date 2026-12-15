import assert from "node:assert/strict";
import { test } from "node:test";

import { randomInt, shuffle } from "../public/js/random.js";

test("shuffle keeps every item exactly once and leaves the input alone", () => {
  const items = Array.from({ length: 78 }, (_, i) => i);
  const copy = [...items];
  const shuffled = shuffle(items);
  assert.deepEqual(items, copy);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), items);
});

test("randomInt stays in range", () => {
  for (let i = 0; i < 10_000; i++) {
    const n = randomInt(7);
    assert.ok(Number.isInteger(n) && n >= 0 && n < 7);
  }
});

test("shuffle puts each item first about equally often", () => {
  const counts = [0, 0, 0, 0];
  const rounds = 40_000;
  for (let i = 0; i < rounds; i++) counts[shuffle([0, 1, 2, 3])[0]]++;
  for (const count of counts) {
    // Expected 10 000 each; 600 is about 7 standard deviations.
    assert.ok(Math.abs(count - rounds / 4) < 600, `counts ${counts}`);
  }
});

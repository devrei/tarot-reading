import assert from "node:assert/strict";
import { test } from "node:test";

import { DECK } from "../public/js/cards.js";
import { decodeSpread, describeShared, encodeSpread } from "../public/js/share-link.js";

const picks = [
  { card: DECK[12], reversed: false },
  { card: DECK[40], reversed: true },
  { card: DECK[3], reversed: false },
];

test("a drawn spread survives the round trip through a link", () => {
  const query = encodeSpread("Past · Present · Future", picks);
  assert.equal(query, "spread=1&cards=12,40r,3");
  const shared = decodeSpread(`?${query}`);
  assert.equal(shared.spread, "Past · Present · Future");
  assert.deepEqual(
    shared.picks.map((p) => [p.position, p.card.name, p.reversed]),
    [
      ["Past", DECK[12].name, false],
      ["Present", DECK[40].name, true],
      ["Future", DECK[3].name, false],
    ]
  );
});

test("broken or tampered links are ignored", () => {
  for (const search of [
    "",
    "?spread=1",
    "?spread=9&cards=1,2,3", // no such spread
    "?spread=1&cards=1,2", // wrong number of cards
    "?spread=1&cards=1,2,78", // no such card
    "?spread=1&cards=1,1,2", // same card twice
    "?spread=1&cards=1,2,x",
    "?spread=1.5&cards=1,2,3",
    "?spread=0&cards=<script>",
  ]) {
    assert.equal(decodeSpread(search), null, search);
  }
});

test("the share text names the cards but nothing personal", () => {
  assert.equal(
    describeShared("Past · Present · Future", picks),
    `My tarot spread (Past · Present · Future): ${DECK[12].name}, ${DECK[40].name} (reversed), ${DECK[3].name}`
  );
});

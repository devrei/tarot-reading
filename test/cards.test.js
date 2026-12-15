import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

import { DECK, SPREADS } from "../public/js/cards.js";

const PUBLIC = new URL("../public/", import.meta.url);

test("deck has 22 Major and 56 Minor Arcana", () => {
  assert.equal(DECK.length, 78);
  assert.equal(DECK.filter((c) => c.arcana === "Major").length, 22);
  assert.equal(DECK.filter((c) => c.arcana === "Minor").length, 56);
});

test("card names are unique", () => {
  assert.equal(new Set(DECK.map((c) => c.name)).size, DECK.length);
});

test("every card has meanings and an image file", () => {
  for (const card of DECK) {
    assert.ok(card.up && card.rev, `${card.name} needs upright and reversed meanings`);
    assert.ok(existsSync(new URL(card.img, PUBLIC)), `${card.img} is missing`);
  }
});

test("Minor Arcana meanings combine rank and suit", () => {
  const ace = DECK.find((c) => c.name === "Ace of Cups");
  assert.equal(ace.up, "a spark, a fresh start in matters of emotion, relationships, intuition");
  assert.equal(ace.img, "cards/Cups01.jpg");
  assert.equal(DECK.find((c) => c.name === "King of Pentacles").img, "cards/Pents14.jpg");
});

test("every spread has at least one position", () => {
  for (const [name, positions] of Object.entries(SPREADS)) {
    assert.ok(positions.length > 0, name);
  }
});

// Share links: the drawn cards packed into a short URL, so someone else can
// open the same spread.
//
//   /?spread=1&cards=12,40r,3
//
//   spread  position of the spread in SPREADS (0 = first)
//   cards   deck positions in DECK, in spread order; "r" marks a reversed card
//
// Only the cards go in the link. The question and the AI reading stay
// private: they are personal, and a link is easy to pass on.

import { DECK, SPREADS } from "./cards.js";

const SPREAD_NAMES = Object.keys(SPREADS);

/** Query string for a drawn spread, e.g. "spread=1&cards=12,40r,3". */
export function encodeSpread(spreadName, picks) {
  const spread = SPREAD_NAMES.indexOf(spreadName);
  const cards = picks.map(({ card, reversed }) => `${DECK.indexOf(card)}${reversed ? "r" : ""}`).join(",");
  return new URLSearchParams({ spread, cards }).toString().replaceAll("%2C", ",");
}

/**
 * Reads a shared spread from a query string. Returns
 * { spread, positions, picks: [{ position, card, reversed }] }, or null when
 * the link is missing, malformed or does not match a spread.
 */
export function decodeSpread(search) {
  const params = new URLSearchParams(search);
  if (!params.has("spread") || !params.has("cards")) return null;

  const spread = SPREAD_NAMES[Number(params.get("spread"))];
  if (!spread || !/^\d+$/.test(params.get("spread"))) return null;
  const positions = SPREADS[spread];

  const parts = params.get("cards").split(",");
  if (parts.length !== positions.length) return null;

  const picks = [];
  for (const [i, part] of parts.entries()) {
    const match = /^(\d{1,2})(r?)$/.exec(part);
    const card = match && DECK[Number(match[1])];
    if (!card || picks.some((p) => p.card === card)) return null; // unknown or repeated card
    picks.push({ position: positions[i], card, reversed: match[2] === "r" });
  }
  return { spread, positions, picks };
}

/** One line describing the spread, used as the share text. */
export function describeShared(spreadName, picks) {
  const cards = picks.map(({ card, reversed }) => `${card.name}${reversed ? " (reversed)" : ""}`).join(", ");
  return `My tarot spread (${spreadName}): ${cards}`;
}

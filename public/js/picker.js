// Shuffle & pick mode: the whole deck is gathered, riffled, then spread out
// face down in gently curved rows. Each click sends a card flying into the
// next empty slot on the table.
//
// Deck states (CSS classes on #deck):
//   is-riffling  the two halves of the pile slide apart and back
//   is-spread    cards laid out and clickable
//   is-done      fading out after the last pick

import { DECK } from "./cards.js";
import { later, reduceMotion } from "./motion.js";
import { isReversed, shuffle } from "./random.js";
import { fillSlot, markNext } from "./table.js";

const deckEl = document.querySelector("#deck");
const cardsEl = document.querySelector("#deck-cards");
const hintEl = document.querySelector("#deck-hint");
let buttons = [];

const CARD_RATIO = 565 / 330; // height / width of the card scans

/**
 * Positions every card through CSS variables (--x, --y, --r).
 * Spread out: rows sized to the available width, each row a slight arc.
 * Gathered: one slightly messy pile in the middle.
 */
function layout(spreadOut) {
  const width = cardsEl.clientWidth;
  const cardWidth = width > 700 ? 64 : 44;
  const cardHeight = cardWidth * CARD_RATIO;
  const rows = width > 900 ? 3 : width > 560 ? 4 : 6;
  const perRow = Math.ceil(buttons.length / rows);
  const step = (width - cardWidth) / (perRow - 1);
  const rowGap = cardHeight * 0.62; // rows overlap a little
  const top = 16;

  cardsEl.style.setProperty("--cw", `${cardWidth}px`);
  cardsEl.style.blockSize = `${(rows - 1) * rowGap + cardHeight + 2 * top}px`;

  buttons.forEach((button, k) => {
    const row = Math.floor(k / perRow);
    const across = (k % perRow) / (perRow - 1) - 0.5; // -0.5 at the left … 0.5 at the right
    const jitter = () => Math.random() - 0.5;
    const [x, y, r] = spreadOut
      ? [(k % perRow) * step, row * rowGap + top + across * across * 40, across * 10]
      : [(width - cardWidth) / 2 + jitter() * 6, ((rows - 1) * rowGap) / 2 + top + jitter() * 6, jitter() * 6];
    button.style.setProperty("--x", `${x.toFixed(1)}px`);
    button.style.setProperty("--y", `${y.toFixed(1)}px`);
    button.style.setProperty("--r", `${r.toFixed(1)}deg`);
  });
}

addEventListener("resize", () => {
  if (!deckEl.hidden && deckEl.classList.contains("is-spread")) layout(true);
});

/** Hides the deck: at once, or after its fade-out. */
export function hideDeck({ fade = false } = {}) {
  deckEl.classList.add("is-done");
  if (fade) later(() => (deckEl.hidden = true), 500);
  else deckEl.hidden = true;
}

/** A face-down copy of the card travels from the deck to its slot. */
function flyCard(from, to) {
  if (reduceMotion) return Promise.resolve();
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const ghost = document.createElement("div");
  ghost.className = "deck-card fly";
  document.body.append(ghost);
  const box = (r) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  const animation = ghost.animate(
    [
      { ...box(a), transform: `rotate(${from.style.getPropertyValue("--r") || "0deg"})` },
      { ...box(b), transform: "none" },
    ],
    { duration: 550, easing: "cubic-bezier(.2,.8,.2,1)" }
  );
  return animation.finished.then(() => ghost.remove());
}

/**
 * Lets the user pick one card per position. Calls `onComplete(picks)` once
 * every slot is filled; each pick is { position, card, reversed, note }.
 */
export function pickFromDeck(positions, slots, onComplete) {
  // Orientation is decided at shuffle time, like a real deck.
  const deck = shuffle(DECK).map((card) => ({ card, reversed: isReversed() }));
  const picks = [];
  let busy = false; // one card in flight at a time

  buttons = deck.map((_, k) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "deck-card";
    button.style.setProperty("--k", k); // staggers the spread-out motion
    button.setAttribute("aria-label", `Card ${k + 1} of ${deck.length}, face down`);
    button.disabled = true;
    button.onclick = () => choose(k);
    return button;
  });
  cardsEl.replaceChildren(...buttons);

  function showNextHint() {
    const n = picks.length;
    markNext(slots, n);
    hintEl.innerHTML = `Choose a card for <b></b> <span>(${n + 1} of ${positions.length})</span>`;
    hintEl.querySelector("b").textContent = positions[n];
  }

  async function choose(k) {
    if (busy || picks.length >= positions.length) return;
    busy = true;
    const button = buttons[k];
    button.disabled = true;
    button.classList.add("is-taken");
    const slot = slots[picks.length];
    await flyCard(button, slot.querySelector(".card"));
    fillSlot(slot, deck[k].card, deck[k].reversed);
    picks.push({ position: positions[picks.length], ...deck[k], note: ` — card ${k + 1} in the spread` });
    busy = false;

    if (picks.length < positions.length) return showNextHint();
    buttons.forEach((b) => (b.disabled = true));
    hintEl.textContent = "Your cards are chosen.";
    hideDeck({ fade: true });
    onComplete(picks);
  }

  // Gathered pile → riffle → spread out
  deckEl.hidden = false;
  deckEl.classList.remove("is-done", "is-spread", "is-riffling");
  hintEl.textContent = "Shuffling…";
  layout(false);
  later(() => deckEl.classList.add("is-riffling"), 150);
  later(() => {
    deckEl.classList.remove("is-riffling");
    deckEl.classList.add("is-spread");
    layout(true);
    buttons.forEach((b) => (b.disabled = false));
    showNextHint();
  }, 1250);
}

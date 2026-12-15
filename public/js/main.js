// Entry point: the question form, spread and mode choices, and the draw.
//
// Modules:
//   cards.js     deck data and spreads
//   random.js    cryptographic shuffle and reversal
//   motion.js    cancellable timers, reduced-motion handling
//   table.js     slots on the table, flipping cards over
//   picker.js    Shuffle & pick mode (deck spread face down)
//   reader.js    AI reader menu and streamed reading
//   markdown.js  safe formatting of the model's text

import { DECK, SPREADS } from "./cards.js";
import { cancelPending, reduceMotion } from "./motion.js";
import { hideDeck, pickFromDeck } from "./picker.js";
import { isReversed, REVERSED_CHANCE, shuffle } from "./random.js";
import { loadProviders, resetReader, showReader } from "./reader.js";
import { fillSlot, renderSlots, revealAll } from "./table.js";

const $ = (selector) => document.querySelector(selector);

const MODES = { quick: "Quick draw", pick: "Shuffle & pick" };
const MODE_KEY = "tarot-mode"; // localStorage key; the only thing the page stores
const DEFAULT_SPREAD = "Past · Present · Future";

/** Adds radio buttons styled as pills. `entries` is [[value, label], …]. */
function addPills(container, name, entries, checked) {
  for (const [value, label] of entries) {
    const pill = document.createElement("label");
    pill.className = "pill";
    pill.innerHTML = `<input type="radio" name="${name}"><span></span>`;
    pill.querySelector("input").value = value;
    pill.querySelector("input").checked = value === checked;
    pill.querySelector("span").textContent = label;
    container.append(pill);
  }
}
const chosen = (name) => document.querySelector(`input[name="${name}"]:checked`).value;

addPills($("#spreads"), "spread", Object.keys(SPREADS).map((n) => [n, n]), DEFAULT_SPREAD);
const savedMode = localStorage.getItem(MODE_KEY);
addPills($("#modes"), "mode", Object.entries(MODES), savedMode in MODES ? savedMode : "quick");

// The main button says what will happen next.
let hasDrawn = false;
function updateDrawLabel() {
  const labels = chosen("mode") === "pick" ? ["Shuffle the deck", "Shuffle again"] : ["Draw cards", "Draw again"];
  $("#draw").textContent = labels[hasDrawn ? 1 : 0];
}
$("#modes").onchange = () => {
  localStorage.setItem(MODE_KEY, chosen("mode"));
  updateDrawLabel();
};
updateDrawLabel();

/** Writes "How this reading was made" and returns what the reader is sent. */
function recordSpread(spread, question, picks, how) {
  const steps = picks.map(
    ({ position, card, reversed, note = "" }, i) =>
      `${i + 1}. ${position}: ${card.name}${reversed ? " (reversed)" : ""}${note}`
  );
  $("#log").textContent =
    `Deck: ${DECK.length} cards → shuffled (Fisher-Yates) → ${how}. ` +
    `Each card has a 1 in ${1 / REVERSED_CHANCE} chance of being reversed.\n` +
    steps.join("\n");

  return {
    spread,
    question,
    cards: picks.map(({ position, card, reversed }) => ({
      position,
      name: card.name,
      reversed,
      meaning: reversed ? card.rev : card.up,
    })),
  };
}

$("#ask").onsubmit = (event) => {
  event.preventDefault();
  cancelPending(); // stop any animation left from the previous draw
  resetReader();
  hideDeck();

  const spread = chosen("spread");
  const positions = SPREADS[spread];
  const question = $("#question").value.trim();
  const slots = renderSlots($("#cards"), positions);
  hasDrawn = true;
  updateDrawLabel();

  if (chosen("mode") === "pick") {
    pickFromDeck(positions, slots, (picks) => {
      const drawn = recordSpread(spread, question, picks, `spread face down; you chose ${positions.length}`);
      revealAll(slots, 500, () => showReader(drawn));
    });
  } else {
    const deck = shuffle(DECK);
    const picks = positions.map((position, i) => ({ position, card: deck[i], reversed: isReversed() }));
    picks.forEach((p, i) => fillSlot(slots[i], p.card, p.reversed));
    const drawn = recordSpread(spread, question, picks, `dealt top ${positions.length}`);
    revealAll(slots, 700, () => showReader(drawn));
  }

  $("#cards").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
};

loadProviders();

// Entry point: wires the wizard's choices to the draw and the reading.
//
// Modules:
//   wizard.js    three-step wizard (Question → Reader → Cards) and summary
//   tones.js     the reader's tones of voice (shared with the server)
//   cards.js     deck data and spreads
//   random.js    cryptographic shuffle and reversal
//   motion.js    cancellable timers, reduced-motion handling
//   table.js     slots on the table, flipping cards over
//   picker.js    Shuffle & pick mode (deck spread face down)
//   reader.js    AI service menu and the streamed reading
//   markdown.js  safe formatting of the model's text
//   share-link.js   cards packed into a share URL, and read back
//   share-dialog.js copy link, social sites, device share menu

import { DECK, SPREADS } from "./cards.js";
import { cancelPending, reduceMotion } from "./motion.js";
import { hideDeck, pickFromDeck } from "./picker.js";
import { isReversed, REVERSED_CHANCE, shuffle } from "./random.js";
import { loadProviders, resetReader, serviceLabel, startReading } from "./reader.js";
import { fillSlot, renderSlots, revealAll } from "./table.js";
import { DEFAULT_TONE, findTone, TONES } from "./tones.js";
import { openShareDialog } from "./share-dialog.js";
import { decodeSpread, describeShared, encodeSpread } from "./share-link.js";
import { goTo, setDrawLabels, showSummary } from "./wizard.js";

const $ = (selector) => document.querySelector(selector);

const MODES = { quick: "Quick draw", pick: "Shuffle & pick" };
const DEFAULT_SPREAD = "Past · Present · Future";

// The page remembers only these two choices, in the browser.
const STORAGE = { mode: "tarot-mode", tone: "tarot-tone" };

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

/** Adds one choice card per tone: name, what to expect, and a sample line. */
function addToneCards(container, checked) {
  for (const tone of TONES) {
    const card = document.createElement("label");
    card.className = "tone";
    card.innerHTML = `
      <input type="radio" name="tone">
      <span class="tone-name"></span>
      <span class="tone-blurb"></span>
      <q class="tone-sample"></q>`;
    card.querySelector("input").value = tone.id;
    card.querySelector("input").checked = tone.id === checked;
    card.querySelector(".tone-name").textContent = tone.name;
    card.querySelector(".tone-blurb").textContent = tone.blurb;
    card.querySelector(".tone-sample").textContent = tone.sample;
    container.append(card);
  }
}

const chosen = (name) => document.querySelector(`input[name="${name}"]:checked`).value;

addPills($("#spreads"), "spread", Object.keys(SPREADS).map((n) => [n, n]), DEFAULT_SPREAD);
const savedMode = localStorage.getItem(STORAGE.mode);
addPills($("#modes"), "mode", Object.entries(MODES), savedMode in MODES ? savedMode : "quick");
addToneCards($("#tones"), findTone(localStorage.getItem(STORAGE.tone) || DEFAULT_TONE).id);

// The draw button says what will happen.
function updateDrawLabels() {
  setDrawLabels(
    chosen("mode") === "pick"
      ? { first: "Shuffle the deck", again: "Shuffle again" }
      : { first: "Draw cards", again: "Draw again" }
  );
}
$("#modes").onchange = () => {
  localStorage.setItem(STORAGE.mode, chosen("mode"));
  updateDrawLabels();
};
$("#tones").onchange = () => localStorage.setItem(STORAGE.tone, chosen("tone"));
updateDrawLabels();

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

// ---- Sharing ----
let lastDraw = null; // { spread, picks } of the most recent draw

function enableSharing(spread, picks) {
  lastDraw = { spread, picks };
  $("#share").hidden = false;
}

$("#share").onclick = () => {
  if (!lastDraw) return;
  const url = `${location.origin}/?${encodeSpread(lastDraw.spread, lastDraw.picks)}`;
  openShareDialog(url, describeShared(lastDraw.spread, lastDraw.picks));
};

/** Opened from a share link: show those cards instead of the wizard. */
function showSharedSpread(shared) {
  $("#ask").hidden = true;
  $("#shared").hidden = false;
  $("#shared-title").textContent = shared.spread;
  const slots = renderSlots($("#cards"), shared.positions);
  shared.picks.forEach((p, i) => fillSlot(slots[i], p.card, p.reversed));
  recordSpread(shared.spread, "", shared.picks, "opened from a share link");
  revealAll(slots, 600, () => {});
}

$("#shared-own").onclick = () => {
  history.replaceState(null, "", "/");
  cancelPending();
  $("#shared").hidden = true;
  $("#ask").hidden = false;
  $("#cards").replaceChildren();
  $("#log").textContent = "Nothing drawn yet.";
  goTo(0);
};

// ---- Drawing ----
$("#ask").onsubmit = (event) => {
  event.preventDefault();
  cancelPending(); // stop any animation left from the previous draw
  resetReader();
  hideDeck();
  $("#share").hidden = true;

  const spread = chosen("spread");
  const mode = chosen("mode");
  const tone = findTone(chosen("tone"));
  const positions = SPREADS[spread];
  const question = $("#question").value.trim();

  showSummary([
    ["Question", question || "General reading"],
    ["Reader", [tone.name, serviceLabel()].filter(Boolean).join(" · ")],
    ["Cards", `${spread} · ${MODES[mode]}`],
  ]);

  const slots = renderSlots($("#cards"), positions);
  // Once every card is face up: offer sharing and start the reading.
  const afterReveal = (picks, drawn) => () => {
    enableSharing(spread, picks);
    startReading(drawn, tone.id);
  };

  if (mode === "pick") {
    pickFromDeck(positions, slots, (picks) => {
      const drawn = recordSpread(spread, question, picks, `spread face down; you chose ${positions.length}`);
      revealAll(slots, 500, afterReveal(picks, drawn));
    });
  } else {
    const deck = shuffle(DECK);
    const picks = positions.map((position, i) => ({ position, card: deck[i], reversed: isReversed() }));
    picks.forEach((p, i) => fillSlot(slots[i], p.card, p.reversed));
    const drawn = recordSpread(spread, question, picks, `dealt top ${positions.length}`);
    revealAll(slots, 700, afterReveal(picks, drawn));
  }

  $("#cards").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
};

loadProviders();

const shared = decodeSpread(location.search);
if (shared) showSharedSpread(shared);

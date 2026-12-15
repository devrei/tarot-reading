const $ = (s) => document.querySelector(s);
let last = null;
let providers = [];

const MODES = { quick: "Quick draw", pick: "Shuffle & pick" };
const MODE_KEY = "tarot-mode";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Radio choices shown as pill buttons
function addPills(container, name, entries, checked) {
  for (const [value, label] of entries) {
    const el = document.createElement("label");
    el.className = "pill";
    el.innerHTML = `<input type="radio" name="${name}" value="${value}"${value === checked ? " checked" : ""}><span>${label}</span>`;
    container.append(el);
  }
}
const chosen = (name) => document.querySelector(`input[name="${name}"]:checked`).value;

const spreadNames = Object.keys(SPREADS);
addPills($("#spreads"), "spread", spreadNames.map((n) => [n, n]), spreadNames[1]);
const savedMode = localStorage.getItem(MODE_KEY);
addPills($("#modes"), "mode", Object.entries(MODES), savedMode in MODES ? savedMode : "quick");

let drawn = false;
function updateDrawLabel() {
  const pick = chosen("mode") === "pick";
  $("#draw").textContent = pick ? (drawn ? "Shuffle again" : "Shuffle the deck") : drawn ? "Draw again" : "Draw cards";
}
$("#modes").onchange = () => {
  localStorage.setItem(MODE_KEY, chosen("mode"));
  updateDrawLabel();
};
updateDrawLabel();

// Fisher-Yates with crypto randomness
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const isReversed = () => crypto.getRandomValues(new Uint8Array(1))[0] % 4 === 0; // 25% reversed

// Timers of the current draw, cleared when a new one starts
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, reduceMotion ? 0 : ms));

// One empty slot per position in the spread
function renderSlots(positions) {
  const table = $("#cards");
  table.innerHTML = "";
  return positions.map((position, i) => {
    const slot = document.createElement("div");
    slot.className = "slot is-empty";
    slot.style.setProperty("--i", i);
    slot.innerHTML = `
      <h3 class="slot-position">${position}</h3>
      <div class="card">
        <div class="card-inner">
          <div class="card-face card-back"></div>
          <div class="card-face card-front"><img alt=""></div>
        </div>
      </div>
      <div class="slot-text">
        <div class="card-name"></div>
        <span class="orientation"></span>
        <p class="meaning"></p>
      </div>`;
    table.append(slot);
    return slot;
  });
}

function fillSlot(slot, card, reversed) {
  slot.classList.remove("is-empty", "is-next");
  slot.querySelector(".card-front").classList.toggle("is-reversed", reversed);
  const img = slot.querySelector("img");
  img.src = card.img;
  img.alt = card.name + (reversed ? ", reversed" : "");
  slot.querySelector(".card-name").textContent = card.name;
  const o = slot.querySelector(".orientation");
  o.textContent = reversed ? "Reversed" : "Upright";
  o.classList.toggle("is-reversed", reversed);
  slot.querySelector(".meaning").textContent = reversed ? card.rev : card.up;
}

// Turn the cards over one by one, then open the reader
function revealAll(slots, start, done) {
  slots.forEach((slot, i) => later(() => slot.classList.add("is-revealed"), start + i * 450));
  later(done, start + slots.length * 450);
}

function startReading(spread, question, picks, how) {
  last = { spread, question, cards: [] };
  const steps = picks.map(({ position, card, reversed, note }, i) => {
    last.cards.push({ position, name: card.name, reversed, meaning: reversed ? card.rev : card.up });
    return `${i + 1}. ${position}: ${card.name}${reversed ? " (reversed)" : ""}${note || ""}`;
  });
  $("#log").textContent =
    `Deck: ${DECK.length} cards → shuffled (Fisher-Yates) → ${how}. ` +
    `Each card has a 1 in 4 chance of being reversed.\n` +
    steps.join("\n");
}

function showReader() {
  $("#reader").hidden = false;
}

$("#ask").onsubmit = (e) => {
  e.preventDefault();
  timers.forEach(clearTimeout);
  timers = [];
  const spread = chosen("spread");
  const positions = SPREADS[spread];
  const question = $("#question").value.trim();
  const slots = renderSlots(positions);
  $("#reader").hidden = true;
  $("#reading").hidden = true;
  $("#reading").innerHTML = "";
  drawn = true;
  updateDrawLabel();

  if (chosen("mode") === "pick") {
    hideDeck(true);
    pickFromDeck(spread, positions, question, slots);
  } else {
    hideDeck(true);
    const deck = shuffle(DECK);
    const picks = positions.map((position, i) => ({ position, card: deck[i], reversed: isReversed() }));
    picks.forEach((p, i) => fillSlot(slots[i], p.card, p.reversed));
    startReading(spread, question, picks, `dealt top ${positions.length}`);
    revealAll(slots, 700, showReader);
  }
  $("#cards").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
};

// ---- Shuffle & pick: the whole deck spread face down ----
const deckEl = $("#deck");
const deckCards = $("#deck-cards");
let deckButtons = [];

function hideDeck(now) {
  deckEl.classList.add("is-done");
  if (now) deckEl.hidden = true;
  else later(() => (deckEl.hidden = true), 500);
}

function layoutDeck(spreadOut) {
  const W = deckCards.clientWidth;
  const cw = W > 700 ? 64 : 44;
  const ch = (cw * 565) / 330;
  const rows = W > 900 ? 3 : W > 560 ? 4 : 6;
  const perRow = Math.ceil(deckButtons.length / rows);
  const step = (W - cw) / (perRow - 1);
  const rowGap = ch * 0.62;
  deckCards.style.setProperty("--cw", cw + "px");
  deckCards.style.blockSize = `${(rows - 1) * rowGap + ch + 32}px`;
  deckButtons.forEach((b, k) => {
    const row = Math.floor(k / perRow);
    const t = (k % perRow) / (perRow - 1) - 0.5; // -0.5 … 0.5 across the row
    let x = (k % perRow) * step;
    let y = row * rowGap + 16 + t * t * 40; // a gentle arc per row
    let r = t * 10;
    if (!spreadOut) {
      // all stacked in the middle, slightly messy
      x = (W - cw) / 2 + (Math.random() - 0.5) * 6;
      y = ((rows - 1) * rowGap) / 2 + 16 + (Math.random() - 0.5) * 6;
      r = (Math.random() - 0.5) * 6;
    }
    b.style.setProperty("--x", x.toFixed(1) + "px");
    b.style.setProperty("--y", y.toFixed(1) + "px");
    b.style.setProperty("--r", r.toFixed(1) + "deg");
  });
}
addEventListener("resize", () => {
  if (!deckEl.hidden && deckEl.classList.contains("is-spread")) layoutDeck(true);
});

function pickFromDeck(spread, positions, question, slots) {
  const deck = shuffle(DECK).map((card) => ({ card, reversed: isReversed() }));
  const picks = [];
  let flying = false;

  deckCards.innerHTML = "";
  deckButtons = deck.map((_, k) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "deck-card";
    b.style.setProperty("--k", k);
    b.setAttribute("aria-label", `Card ${k + 1} of ${deck.length}, face down`);
    b.disabled = true;
    deckCards.append(b);
    return b;
  });

  const hint = $("#deck-hint");
  const nextHint = () => {
    const n = picks.length;
    slots.forEach((s, i) => s.classList.toggle("is-next", i === n));
    hint.innerHTML = `Choose a card for <b>${positions[n]}</b> <span>(${n + 1} of ${positions.length})</span>`;
  };

  deckEl.hidden = false;
  deckEl.classList.remove("is-done", "is-spread", "is-riffling");
  hint.textContent = "Shuffling…";
  layoutDeck(false);

  // stacked → riffle → spread out
  later(() => deckEl.classList.add("is-riffling"), 150);
  later(() => {
    deckEl.classList.remove("is-riffling");
    deckEl.classList.add("is-spread");
    layoutDeck(true);
    deckButtons.forEach((b) => (b.disabled = false));
    nextHint();
  }, 1250);

  deckButtons.forEach((b, k) =>
    (b.onclick = async () => {
      if (flying || picks.length >= positions.length) return;
      flying = true;
      b.disabled = true;
      b.classList.add("is-taken");
      const slot = slots[picks.length];
      await flyCard(b, slot.querySelector(".card"));
      fillSlot(slot, deck[k].card, deck[k].reversed);
      picks.push({ position: positions[picks.length], ...deck[k], note: ` — card ${k + 1} in the spread` });
      flying = false;

      if (picks.length < positions.length) return nextHint();
      deckButtons.forEach((x) => (x.disabled = true));
      hint.textContent = "Your cards are chosen.";
      startReading(spread, question, picks, `spread face down; you chose ${positions.length}`);
      hideDeck(false);
      revealAll(slots, 500, showReader);
    })
  );
}

// A face-down card travels from the deck into its slot
function flyCard(from, to) {
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (reduceMotion) return Promise.resolve();
  const ghost = document.createElement("div");
  ghost.className = "deck-card fly";
  document.body.append(ghost);
  const anim = ghost.animate(
    [
      { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px", transform: `rotate(${from.style.getPropertyValue("--r") || "0deg"})` },
      { left: b.left + "px", top: b.top + "px", width: b.width + "px", height: b.height + "px", transform: "none" },
    ],
    { duration: 550, easing: "cubic-bezier(.2,.8,.2,1)" }
  );
  return anim.finished.then(() => ghost.remove());
}

// Readers the server can use: OpenRouter (with a key) and/or local Ollama
async function loadProviders() {
  try {
    const r = await fetch("/api/providers");
    providers = (await r.json()).providers || [];
  } catch {
    providers = [];
  }
  const sel = $("#provider");
  sel.innerHTML = "";
  providers.forEach((p) => {
    const o = new Option(p.available ? p.label : `${p.label} (no API key)`, p.id);
    o.disabled = !p.available;
    sel.add(o);
  });
  const usable = providers.find((p) => p.available);
  if (!usable) {
    $("#reader-controls").hidden = true;
    $("#reader-note").textContent =
      "No reader is available. Add OPENROUTER_API_KEY to .env and restart the server, or start Ollama on this computer, then reload.";
    return;
  }
  sel.value = usable.id;
  sel.onchange = showModels;
  showModels();
}

function showModels() {
  const p = providers.find((x) => x.id === $("#provider").value);
  const sel = $("#model");
  sel.innerHTML = "";
  p.models.forEach((m) => sel.add(new Option(m, m, m === p.model, m === p.model)));
  $("#model-wrap").hidden = p.models.length < 2;
  const openrouter = providers.find((x) => x.id === "openrouter");
  $("#reader-note").textContent =
    p.id === "ollama"
      ? "Runs on this computer; nothing leaves it." +
        (openrouter && !openrouter.available ? " OpenRouter needs OPENROUTER_API_KEY in .env." : "")
      : `Sent to OpenRouter (${p.model}).`;
}

// A tiny, safe Markdown subset: paragraphs, **bold**, *italic*, headings, lists, rules
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function inline(s) {
  return s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
}
function renderMarkdown(text) {
  return escapeHtml(text)
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const b = block.trim();
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(b)) return "<hr>";
      if (/^#{1,6}\s/.test(b)) return `<h3>${inline(b.replace(/^#+\s*/, ""))}</h3>`;
      if (b.split("\n").every((l) => /^\s*[-*•]\s/.test(l))) {
        return "<ul>" + b.split("\n").map((l) => `<li>${inline(l.replace(/^\s*[-*•]\s/, ""))}</li>`).join("") + "</ul>";
      }
      return `<p>${inline(b).replace(/\s*\n\s*/g, "<br>")}</p>`;
    })
    .join("");
}

$("#read").onclick = async () => {
  if (!last) return;
  const out = $("#reading");
  const button = $("#read");
  out.hidden = false;
  out.className = "reading is-waiting";
  out.innerHTML = "<p>The reader is studying your cards…</p>";
  button.disabled = true;

  try {
    const r = await fetch("/api/reading", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...last, provider: $("#provider").value, model: $("#model").value }),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(j.error || "Something went wrong.");
    }
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      if (text.trim()) {
        out.className = "reading is-streaming";
        out.innerHTML = renderMarkdown(text);
      }
    }
    if (!text.trim()) throw new Error("The model returned no text. Try again.");
    out.className = "reading";
  } catch (e) {
    out.className = "reading is-error";
    out.innerHTML = `<p>${escapeHtml(e.message === "Failed to fetch" ? "Could not reach the server." : e.message)}</p>`;
  } finally {
    button.disabled = false;
    button.textContent = "Ask again";
  }
};

loadProviders();

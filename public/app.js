const $ = (s) => document.querySelector(s);
let last = null;
let providers = [];

// Spread choice as pill buttons
Object.keys(SPREADS).forEach((name, i) => {
  const label = document.createElement("label");
  label.className = "pill";
  label.innerHTML = `<input type="radio" name="spread" value="${name}"${i === 1 ? " checked" : ""}><span>${name}</span>`;
  $("#spreads").append(label);
});
const chosenSpread = () => document.querySelector('input[name="spread"]:checked').value;

// Fisher-Yates with crypto randomness
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

$("#ask").onsubmit = (e) => {
  e.preventDefault();
  const spread = chosenSpread();
  const positions = SPREADS[spread];
  const deck = shuffle(DECK);
  const table = $("#cards");
  const steps = [];
  table.innerHTML = "";
  last = { spread, question: $("#question").value.trim(), cards: [] };

  positions.forEach((position, i) => {
    const card = deck[i];
    const reversed = crypto.getRandomValues(new Uint8Array(1))[0] % 4 === 0; // 25% reversed
    const meaning = reversed ? card.rev : card.up;
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.style.setProperty("--i", i);
    slot.innerHTML = `
      <h3 class="slot-position">${position}</h3>
      <div class="card">
        <div class="card-inner">
          <div class="card-face card-back"></div>
          <div class="card-face card-front${reversed ? " is-reversed" : ""}">
            <img src="${card.img}" alt="${card.name}${reversed ? ", reversed" : ""}">
          </div>
        </div>
      </div>
      <div class="slot-text">
        <div class="card-name">${card.name}</div>
        <span class="orientation${reversed ? " is-reversed" : ""}">${reversed ? "Reversed" : "Upright"}</span>
        <p class="meaning">${meaning}</p>
      </div>`;
    table.append(slot);
    // Turn each card over after it lands, one by one
    setTimeout(() => slot.classList.add("is-revealed"), reduceMotion ? 0 : 700 + i * 450);

    last.cards.push({ position, name: card.name, reversed, meaning });
    steps.push(`${i + 1}. ${position}: ${card.name}${reversed ? " (reversed)" : ""}`);
  });

  $("#log").textContent =
    `Deck: ${DECK.length} cards → shuffled (Fisher-Yates) → dealt top ${positions.length}. ` +
    `Each card has a 1 in 4 chance of being reversed.\n` +
    steps.join("\n");

  $("#reader").hidden = false;
  $("#reading").hidden = true;
  $("#reading").innerHTML = "";
  $("#draw").textContent = "Draw again";
  table.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
};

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
  providers.forEach((p) => sel.add(new Option(p.label, p.id)));
  if (!providers.length) {
    $("#reader-controls").hidden = true;
    $("#reader-note").textContent =
      "No reader is available. Start Ollama on this computer, or set OPENROUTER_API_KEY on the server, then reload.";
    return;
  }
  sel.onchange = showModels;
  showModels();
}

function showModels() {
  const p = providers.find((x) => x.id === $("#provider").value);
  const sel = $("#model");
  sel.innerHTML = "";
  p.models.forEach((m) => sel.add(new Option(m, m, m === p.model, m === p.model)));
  $("#model-wrap").hidden = p.models.length < 2;
  $("#reader-note").textContent =
    p.id === "ollama" ? "Runs on this computer; nothing leaves it." : `Sent to OpenRouter (${p.model}).`;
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

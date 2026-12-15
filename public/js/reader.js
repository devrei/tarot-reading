// The reader panel: which AI reads the cards, and showing its answer as it
// arrives. The list of readers comes from the server (GET /api/providers).

import { escapeHtml, renderMarkdown } from "./markdown.js";

const $ = (selector) => document.querySelector(selector);
const panel = $("#reader");
const providerSelect = $("#provider");
const modelSelect = $("#model");
const note = $("#reader-note");
const output = $("#reading");
const askButton = $("#read");

let providers = [];
let currentSpread = null; // set by showReader, sent with each request

const NO_KEY_HINT = "OpenRouter needs OPENROUTER_API_KEY in .env.";

/** Fills the reader menu. OpenRouter is preferred; Ollama is the fallback. */
export async function loadProviders() {
  try {
    const response = await fetch("/api/providers");
    providers = (await response.json()).providers || [];
  } catch {
    providers = [];
  }

  providerSelect.replaceChildren(
    ...providers.map((p) => {
      const option = new Option(p.available ? p.label : `${p.label} (no API key)`, p.id);
      option.disabled = !p.available;
      return option;
    })
  );

  const usable = providers.find((p) => p.available);
  if (!usable) {
    $("#reader-controls").hidden = true;
    note.textContent =
      "No reader is available. Add OPENROUTER_API_KEY to .env and restart the server, or start Ollama on this computer, then reload.";
    return;
  }
  providerSelect.value = usable.id;
  providerSelect.onchange = showModels;
  showModels();
}

function showModels() {
  const provider = providers.find((p) => p.id === providerSelect.value);
  modelSelect.replaceChildren(...provider.models.map((m) => new Option(m, m, m === provider.model, m === provider.model)));
  $("#model-wrap").hidden = provider.models.length < 2;

  const openrouter = providers.find((p) => p.id === "openrouter");
  note.textContent =
    provider.id === "ollama"
      ? `Runs on this computer; nothing leaves it.${openrouter && !openrouter.available ? ` ${NO_KEY_HINT}` : ""}`
      : `Sent to OpenRouter (${provider.model}).`;
}

/** Shows the panel for a newly drawn spread: { spread, question, cards }. */
export function showReader(spread) {
  currentSpread = spread;
  panel.hidden = false;
}

/** Hides the panel and clears the previous reading. */
export function resetReader() {
  currentSpread = null;
  panel.hidden = true;
  output.hidden = true;
  output.replaceChildren();
  askButton.textContent = "Ask the reader";
}

function setOutput(state, html) {
  output.className = `reading${state ? ` is-${state}` : ""}`;
  output.innerHTML = html;
}

/** Sends the spread to the server and renders the answer as it streams in. */
async function ask() {
  if (!currentSpread) return;
  output.hidden = false;
  setOutput("waiting", "<p>The reader is studying your cards…</p>");
  askButton.disabled = true;

  try {
    const response = await fetch("/api/reading", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...currentSpread, provider: providerSelect.value, model: modelSelect.value }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "Something went wrong.");
    }

    const stream = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      if (text.trim()) setOutput("streaming", renderMarkdown(text));
    }
    if (!text.trim()) throw new Error("The model returned no text. Try again.");
    setOutput("", renderMarkdown(text));
  } catch (error) {
    const message = error instanceof TypeError ? "Could not reach the server." : error.message;
    setOutput("error", `<p>${escapeHtml(message)}</p>`);
  } finally {
    askButton.disabled = false;
    askButton.textContent = "Ask again";
  }
}

askButton.onclick = ask;

// The AI reader. The AI service and model are chosen in the wizard (step 2);
// the list of services comes from the server (GET /api/providers). Once the
// cards are turned over, the reading starts by itself and is shown as it
// arrives.

import { escapeHtml, renderMarkdown } from "./markdown.js";
import { findTone } from "./tones.js";

const $ = (selector) => document.querySelector(selector);
const panel = $("#reader");
const who = $("#reader-who");
const providerSelect = $("#provider");
const modelSelect = $("#model");
const note = $("#reader-note");
const output = $("#reading");
const againButton = $("#read");

let providers = [];
let request = null; // the last spread and tone, resent by "Ask again"
let run = 0; // bumped on every new request, so a stale stream stops writing

const NO_KEY_HINT = "OpenRouter needs OPENROUTER_API_KEY in .env.";

/** Fills the AI service menu. OpenRouter is preferred; Ollama is the fallback. */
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
      "No AI service is available, so you will see the cards and their meanings without a reading. " +
      "To add one: put OPENROUTER_API_KEY in .env and restart the server, or start Ollama on this computer.";
    return;
  }
  providerSelect.value = usable.id;
  providerSelect.onchange = showModels;
  showModels();
}

const selectedProvider = () => providers.find((p) => p.id === providerSelect.value && p.available);

function showModels() {
  const provider = selectedProvider();
  modelSelect.replaceChildren(...provider.models.map((m) => new Option(m, m, m === provider.model, m === provider.model)));
  $("#model-wrap").hidden = provider.models.length < 2;

  const openrouter = providers.find((p) => p.id === "openrouter");
  note.textContent =
    provider.id === "ollama"
      ? `Runs on this computer; nothing leaves it.${openrouter && !openrouter.available ? ` ${NO_KEY_HINT}` : ""}`
      : "Your question and cards are sent to OpenRouter.";
}

/** "OpenRouter · openrouter/free", or null when no service is available. */
export function serviceLabel() {
  const provider = selectedProvider();
  return provider ? `${provider.label} · ${modelSelect.value}` : null;
}

/** Hides the panel and clears the previous reading (a new draw has started). */
export function resetReader() {
  run++;
  request = null;
  panel.hidden = true;
  output.hidden = true;
  output.replaceChildren();
  againButton.hidden = true;
}

/**
 * Opens the panel for a drawn spread ({ spread, question, cards }) and starts
 * the reading in the chosen tone.
 */
export function startReading(spread, toneId) {
  const tone = findTone(toneId);
  const service = serviceLabel();
  panel.hidden = false;
  who.textContent = service ? `${tone.name} · ${service}` : tone.name;

  if (!service) {
    output.hidden = false;
    setOutput("error", "<p>No AI service is available, so there is no reading this time. The cards and their meanings are above.</p>");
    return;
  }
  request = { ...spread, tone: tone.id, provider: providerSelect.value, model: modelSelect.value };
  ask();
}

function setOutput(state, html) {
  output.className = `reading${state ? ` is-${state}` : ""}`;
  output.innerHTML = html;
}

/** Sends the request to the server and renders the answer as it streams in. */
async function ask() {
  if (!request) return;
  const thisRun = ++run;
  const current = () => thisRun === run;
  output.hidden = false;
  setOutput("waiting", "<p>The reader is studying your cards…</p>");
  againButton.hidden = true;

  try {
    const response = await fetch("/api/reading", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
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
      if (!current()) return stream.cancel();
      text += decoder.decode(value, { stream: true });
      if (text.trim()) setOutput("streaming", renderMarkdown(text));
    }
    if (!current()) return;
    if (!text.trim()) throw new Error("The model returned no text. Try again.");
    setOutput("", renderMarkdown(text));
  } catch (error) {
    if (!current()) return;
    const message = error instanceof TypeError ? "Could not reach the server." : error.message;
    setOutput("error", `<p>${escapeHtml(message)}</p>`);
  } finally {
    if (current()) againButton.hidden = false;
  }
}

againButton.onclick = ask;

// The AI readers the page can choose from, in the order they are offered.
//
// To add a reader, create a module next to these that exports:
//   id       short name the page sends back, e.g. "openrouter"
//   label    name shown in the reader menu
//   status() resolves to { available, models, model }
//   read(messages, model)  async generator yielding the reading as text
// then add it to the list below.

import * as openrouter from "./openrouter.js";
import * as ollama from "./ollama.js";

const READERS = [openrouter, ollama];

export function findReader(id) {
  return READERS.find((r) => r.id === id);
}

/**
 * What the page needs to build its reader menu. OpenRouter is always listed
 * (shown as unavailable without a key); other readers only when available.
 */
export async function listReaders() {
  const list = await Promise.all(
    READERS.map(async (r) => ({ id: r.id, label: r.label, ...(await r.status()) }))
  );
  return list.filter((r) => r.available || r.id === openrouter.id);
}

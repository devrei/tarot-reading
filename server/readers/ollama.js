// Local Ollama: optional reader that runs on the same computer as the server.
// Offered only while Ollama is running and has at least one model installed.

import { config } from "../config.js";
import { HttpError } from "../http.js";

const { url, model: preferredModel } = config.ollama;

export const id = "ollama";
export const label = "Local Ollama";

/** Names of the installed models, or null when Ollama is not running. */
async function installedModels() {
  try {
    const response = await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return null;
    const data = await response.json();
    return (data.models || []).map((m) => m.name);
  } catch {
    return null;
  }
}

export async function status() {
  const models = await installedModels();
  if (!models?.length) return { available: false, models: [], model: "" };
  return {
    available: true,
    models,
    model: models.includes(preferredModel) ? preferredModel : models[0],
  };
}

/**
 * Yields the reading piece by piece as Ollama writes it. Ollama streams one
 * JSON object per line; only the answer text is passed on.
 */
export async function* read(messages, model) {
  const models = await installedModels();
  if (!models) throw new HttpError(503, `Ollama is not running at ${url}.`);
  if (!models.includes(model)) throw new HttpError(400, "That model is not installed in Ollama.");

  let response;
  try {
    response = await fetch(`${url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, stream: true }),
    });
  } catch {
    throw new HttpError(502, "Could not reach Ollama.");
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new HttpError(502, data.error || "Ollama returned an error.");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop(); // keep a partial line for the next chunk
    for (const line of lines) {
      if (!line.trim()) continue;
      const text = JSON.parse(line).message?.content;
      if (text) yield text;
    }
  }
}

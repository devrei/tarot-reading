// OpenRouter: the main reader. Needs OPENROUTER_API_KEY; the key never leaves
// the server.

import { config } from "../config.js";
import { HttpError } from "../http.js";

const { apiKey, model, url } = config.openrouter;

export const id = "openrouter";
export const label = "OpenRouter";

/** Whether this reader can be used, and with which models. */
export async function status() {
  return { available: Boolean(apiKey), models: [model], model };
}

/**
 * Yields the reading as text. OpenRouter is asked for the whole answer at
 * once, so this yields a single chunk.
 */
export async function* read(messages) {
  if (!apiKey) {
    throw new HttpError(503, "OpenRouter needs an API key: add OPENROUTER_API_KEY to .env and restart the server.");
  }
  let response, data;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages }),
    });
    data = await response.json();
  } catch {
    throw new HttpError(502, "Could not reach OpenRouter.");
  }
  // OpenRouter answers an unknown, deleted or disabled key with 401 and the
  // unhelpful "User not found.", so say what to fix instead.
  if (response.status === 401) {
    throw new HttpError(
      502,
      "OpenRouter did not accept the API key. Check OPENROUTER_API_KEY (on Vercel: then redeploy, " +
        "since changed variables only apply to new deployments)."
    );
  }
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new HttpError(502, data.error?.message || "The model returned no text. Try again.");
  yield text;
}

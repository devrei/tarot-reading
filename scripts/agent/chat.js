// Chat completions with tool calls, through any OpenAI-compatible service
// (see providers.js), with a fallback list of models. Free models are often rate-limited or busy, and a model sometimes
// writes a tool call the service cannot parse, so each call tries the models
// in order, up to three times, with a pause between attempts.

import { provider } from "./providers.js";

const TIMEOUT_MS = 180_000;

const PAUSES_MS = [0, 5_000, 20_000];

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends one chat request. Returns { message, model, usage }.
 * `models` is tried in order; the first model that answers wins.
 */
export async function chat({ messages, tools, models, service = provider() }) {
  const { url, keyEnv } = service;
  const apiKey = keyEnv && process.env[keyEnv];
  if (keyEnv && !apiKey) throw new Error(`${keyEnv} is not set.`);
  const errors = [];

  for (const wait of PAUSES_MS) {
    await pause(wait);
    for (const model of models) {
      try {
        const res = await fetch(url, {
          method: "POST",
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: {
            ...(apiKey && { Authorization: `Bearer ${apiKey}` }),
            "Content-Type": "application/json",
            "X-Title": "Tarot Reading agents",
          },
          body: JSON.stringify({ model, messages, tools, temperature: 0.2 }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || body.error) {
          const status = body.error?.code ?? res.status;
          errors.push(`${model}: ${status} ${body.error?.message ?? res.statusText}`);
          // A rejected key will not work for the next model either.
          if (Number(status) === 401) break;
          continue;
        }
        const message = body.choices?.[0]?.message;
        if (!message) {
          errors.push(`${model}: empty answer`);
          continue;
        }
        return { message, model: body.model ?? model, usage: body.usage ?? {} };
      } catch (err) {
        errors.push(`${model}: ${err.name === "TimeoutError" ? "timed out" : err.message}`);
      }
    }
  }
  throw new Error(`No model answered.\n${errors.join("\n")}`);
}

// Chat completions through OpenRouter, with tool calls and a fallback list of
// models. Free models are often rate-limited or busy, and a model sometimes
// writes a tool call the service cannot parse, so each call tries the models
// in order, up to three times, with a pause between attempts.
//
// AGENT_API_URL points it at another OpenAI-compatible service instead, such
// as Ollama (http://localhost:11434/v1/chat/completions) for local trials.

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 180_000;

const PAUSES_MS = [0, 5_000, 20_000];

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends one chat request. Returns { message, model, usage }.
 * `models` is tried in order; the first model that answers wins.
 */
export async function chat({ messages, tools, models, apiKey = process.env.OPENROUTER_API_KEY, url = process.env.AGENT_API_URL ?? OPENROUTER_URL }) {
  if (!apiKey && url === OPENROUTER_URL) throw new Error("OPENROUTER_API_KEY is not set.");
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

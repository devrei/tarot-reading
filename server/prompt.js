// What the AI reader is told. Every reader gets the same messages, so readings
// differ only by model.

export const SYSTEM_PROMPT =
  "You are a thoughtful tarot reader. Interpret the cards given, position by position, " +
  "then weave them into one short reflective summary (under 220 words). Be warm and concrete, " +
  "treat this as reflection and entertainment, never predict death, illness or finances as fact. " +
  "Use a short bold label for each position, then a paragraph for the summary.";

// The page sends at most a few short strings; anything longer is cut, so a
// request cannot grow the prompt (and the model bill) without limit.
const MAX_CARDS = 10;
const clip = (value, length) => String(value ?? "").slice(0, length);

/** Turns the drawn spread from the page into the user message. */
export function describeSpread(request) {
  const cards = (Array.isArray(request.cards) ? request.cards : [])
    .slice(0, MAX_CARDS)
    .map(
      (c) =>
        `- ${clip(c.position, 40)}: ${clip(c.name, 40)}${c.reversed ? " (reversed)" : ""}` +
        ` - ${clip(c.meaning, 200)}`
    )
    .join("\n");
  const question = clip(request.question, 300).trim() || "(none, general reading)";
  return `Spread: ${clip(request.spread, 60)}\nQuestion: ${question}\nCards:\n${cards}`;
}

/** Chat messages in the shape both OpenRouter and Ollama accept. */
export function buildMessages(request) {
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: describeSpread(request) },
  ];
}

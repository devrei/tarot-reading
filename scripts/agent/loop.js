// One agent run: send the conversation, run the tools the model asks for, and
// repeat until it calls `finish` or runs out of steps. Every step is logged.

import { chat as openrouterChat } from "./openrouter.js";

/**
 * Runs an agent until it finishes.
 *
 *   system, prompt  its instructions and the task
 *   tools           from makeTools(): { definitions, run(name, args) }
 *   finish          JSON schema for the `finish` tool's arguments (the result)
 *   models          OpenRouter model ids, tried in order
 *   maxSteps        model calls allowed before giving up
 *   proseField      if set, a plain-text answer (no tool call) is taken as
 *                   the result, under this name: models often write a plan
 *                   instead of calling finish
 *   log             array that receives one entry per event
 *   chat            for tests: a stand-in for openrouter's chat()
 *
 * Returns { ok, result, steps, models, tokens, reason }.
 */
export async function runAgent({ system, prompt, tools, finish, models, maxSteps = 30, proseField, log = [], chat = openrouterChat }) {
  const definitions = [
    ...tools.definitions,
    { type: "function", function: { name: "finish", description: "Call this once, when the task is done.", parameters: finish } },
  ];
  const messages = [
    { role: "system", content: system },
    { role: "user", content: prompt },
  ];
  const used = new Set();
  let tokens = 0;
  let nudged = false;
  const failures = new Map(); // identical failing calls, to notice when it is stuck

  for (let step = 1; step <= maxSteps; step++) {
    const { message, model, usage } = await chat({ messages, tools: definitions, models });
    used.add(model);
    tokens += usage.total_tokens ?? 0;
    messages.push({ role: "assistant", content: message.content ?? "", tool_calls: message.tool_calls });
    log.push({ step, model, text: message.content ?? "", calls: (message.tool_calls ?? []).map((c) => c.function.name) });

    const calls = message.tool_calls ?? [];
    if (calls.length === 0) {
      const text = (message.content ?? "").trim();
      if (proseField && text.length >= 40) {
        log.push({ step, finish: { [proseField]: text }, prose: true });
        return { ok: true, result: { [proseField]: text }, steps: step, models: [...used], tokens };
      }
      // Some models answer in prose instead of calling a tool. Ask once.
      if (nudged) return { ok: false, steps: step, models: [...used], tokens, reason: "The model stopped without calling finish." };
      nudged = true;
      messages.push({ role: "user", content: "Use the tools to continue, and call finish when you are done." });
      continue;
    }

    for (const call of calls) {
      let args;
      try {
        args = JSON.parse(call.function.arguments || "{}");
      } catch {
        args = null;
      }
      if (call.function.name === "finish" && args) {
        log.push({ step, finish: args });
        return { ok: true, result: args, steps: step, models: [...used], tokens };
      }
      const output = args ? await tools.run(call.function.name, args) : "Error: the arguments were not valid JSON.";
      log.push({ step, tool: call.function.name, args, output: output.slice(0, 2000) });
      if (/^(Error|old_text|There is no tool)/.test(output)) {
        const key = `${call.function.name} ${call.function.arguments}`;
        failures.set(key, (failures.get(key) ?? 0) + 1);
        if (failures.get(key) >= 3) {
          return { ok: false, steps: step, models: [...used], tokens, reason: `Stuck: the same ${call.function.name} call failed 3 times.` };
        }
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: output });
    }
  }
  return { ok: false, steps: maxSteps, models: [...used], tokens, reason: `Step limit (${maxSteps}) reached.` };
}

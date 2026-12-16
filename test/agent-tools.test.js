import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { runAgent } from "../scripts/agent/loop.js";
import { normalizeReview } from "../scripts/agent/roles.js";
import { modelsFor, provider } from "../scripts/agent/providers.js";
import { firstDifference, makeTools, safePath, stripLineNumbers } from "../scripts/agent/tools.js";

const root = mkdtempSync(join(tmpdir(), "agent-tools-"));

test("agent paths stay inside the repository and out of secrets", () => {
  assert.equal(safePath(root, "public/js/tones.js").rel, "public/js/tones.js");
  assert.equal(safePath(root, "/public/js/tones.js").rel, "public/js/tones.js");
  for (const bad of ["../outside.txt", "public/../../x", ".git/config", ".env", "server/.env.local", "node_modules/x/index.js"]) {
    assert.throws(() => safePath(root, bad), undefined, bad);
  }
  assert.equal(safePath(root, ".env.example").rel, ".env.example");
});

test("agents cannot write protected files", async () => {
  const tools = makeTools(root, ["write_file"]);
  for (const path of ["scripts/agent/loop.js", ".github/workflows/agent.yml", "server/prompt.js", "REVIEW_RULES.md", "test/safety/voice.test.js"]) {
    assert.match(await tools.run("write_file", { path, content: "x" }), /protected/, path);
  }
  assert.match(await tools.run("write_file", { path: "public/js/new.js", content: "ok\n" }), /Wrote/);
});

test("write_file creates files but does not overwrite them", async () => {
  const tools = makeTools(root, ["write_file"]);
  assert.match(await tools.run("write_file", { path: "c.txt", content: "first\n" }), /Wrote/);
  assert.match(await tools.run("write_file", { path: "c.txt", content: "second\n" }), /already exists. Use replace_in_file/);
  assert.equal(readFileSync(join(root, "c.txt"), "utf8"), "first\n");
});

test("replace_in_file needs text that occurs exactly once", async () => {
  writeFileSync(join(root, "a.txt"), "one two two\n");
  const tools = makeTools(root, ["replace_in_file"]);
  assert.match(await tools.run("replace_in_file", { path: "a.txt", old_text: "two", new_text: "2" }), /2 times/);
  assert.match(await tools.run("replace_in_file", { path: "a.txt", old_text: "one", new_text: "$1" }), /Updated/);
  assert.equal(readFileSync(join(root, "a.txt"), "utf8"), "$1 two two\n");
});

test("a failed replace says where the text stops matching", async () => {
  writeFileSync(join(root, "d.js"), 'voice:\n  "one " +\n  "two",\n');
  const tools = makeTools(root, ["replace_in_file"]);
  const out = await tools.run("replace_in_file", { path: "d.js", old_text: 'voice:\n  "one "\n  "two",', new_text: "x" });
  assert.match(out, /not in d\.js/);
  assert.match(out, /the file has " \+/);
  assert.equal(firstDifference("abc", "xyz"), "Not even the first characters of old_text are in the file.");
});

test("line numbers pasted from read_file are ignored", async () => {
  assert.equal(stripLineNumbers("12\t  },\n13\t];"), "  },\n];");
  assert.equal(stripLineNumbers("a\tb\n13\tc"), "a\tb\n13\tc");
  writeFileSync(join(root, "e.js"), "  },\n];\n");
  const tools = makeTools(root, ["replace_in_file"]);
  assert.match(await tools.run("replace_in_file", { path: "e.js", old_text: "1\t  },\n2\t];", new_text: "  },\n  { id: 1 },\n];" }), /Updated/);
});

test("a role can only use the tools it was given", async () => {
  const reviewer = makeTools(root, ["read_file"]);
  assert.deepEqual(reviewer.definitions.map((d) => d.function.name), ["read_file"]);
  assert.match(await reviewer.run("write_file", { path: "b.txt", content: "x" }), /no tool called write_file. Your tools are: read_file/);
});

// A scripted stand-in for the model: each call returns the next message.
const scripted = (...messages) => {
  let i = 0;
  return async () => ({ message: messages[i++], model: "test-model", usage: { total_tokens: 10 } });
};
const call = (name, args, id = name) => ({ id, type: "function", function: { name, arguments: JSON.stringify(args) } });
const noTools = { definitions: [], run: async (name) => `ran ${name}` };

test("the loop runs tools until the model calls finish", async () => {
  const log = [];
  const result = await runAgent({
    system: "s", prompt: "p", finish: { type: "object" }, models: ["m"], log,
    tools: noTools,
    chat: scripted({ tool_calls: [call("read_file", { path: "x" })] }, { tool_calls: [call("finish", { plan: "done" })] }),
  });
  assert.deepEqual(result.result, { plan: "done" });
  assert.equal(result.steps, 2);
  assert.equal(result.tokens, 20);
  assert.equal(log.find((e) => e.tool).output, "ran read_file");
});

test("a role may accept a plain-text answer as its result", async () => {
  const plan = "1. Add the tone to public/js/tones.js.\n2. Add a test.";
  const result = await runAgent({
    system: "s", prompt: "p", finish: {}, models: ["m"], tools: noTools, proseField: "plan",
    chat: scripted({ content: plan }),
  });
  assert.deepEqual(result.result, { plan });
});

test("the loop stops when the same call keeps failing", async () => {
  const failing = { definitions: [], run: async () => "old_text is not in a.js." };
  const same = async () => ({ message: { tool_calls: [call("replace_in_file", { path: "a.js", old_text: "x", new_text: "y" })] }, model: "m", usage: {} });
  const result = await runAgent({ system: "s", prompt: "p", finish: {}, models: ["m"], tools: failing, maxSteps: 10, chat: same });
  assert.equal(result.ok, false);
  assert.equal(result.steps, 3);
  assert.match(result.reason, /Stuck/);
});

test("the loop stops at the step limit, and after prose twice", async () => {
  const forever = async () => ({ message: { tool_calls: [call("search", { pattern: "x" })] }, model: "m", usage: {} });
  const capped = await runAgent({ system: "s", prompt: "p", finish: {}, models: ["m"], tools: noTools, maxSteps: 3, chat: forever });
  assert.equal(capped.ok, false);
  assert.match(capped.reason, /Step limit \(3\)/);

  const chatty = await runAgent({
    system: "s", prompt: "p", finish: {}, models: ["m"], tools: noTools,
    chat: scripted({ content: "Here is my plan…" }, { content: "As I said…" }),
  });
  assert.equal(chatty.ok, false);
  assert.match(chatty.reason, /without calling finish/);
});

test("a review verdict counts as approval however the model spells it", () => {
  for (const verdict of ["approve", "approved", "Approve", " APPROVED "]) {
    assert.equal(normalizeReview({ verdict, problems: [] }).verdict, "approve", verdict);
  }
  for (const verdict of ["request_changes", "changes requested", "", undefined]) {
    assert.equal(normalizeReview({ verdict }).verdict, "request_changes", String(verdict));
  }
  assert.deepEqual(normalizeReview({ verdict: "approve", problems: "none" }).problems, []);
});

test("the model service follows the keys that are set", () => {
  assert.equal(provider({ OPENROUTER_API_KEY: "k" }).name, "openrouter");
  assert.equal(provider({ OLLAMA_API_KEY: "k", OPENROUTER_API_KEY: "k" }).name, "ollama-cloud");
  assert.equal(provider({ AGENT_PROVIDER: "ollama-local", OLLAMA_API_KEY: "k" }).name, "ollama-local");
  assert.throws(() => provider({ AGENT_PROVIDER: "nope" }), /Unknown AGENT_PROVIDER/);
  assert.deepEqual(modelsFor("coder", { AGENT_MODELS_CODER: "a, b" }), ["a", "b"]);
  const cloud = { OLLAMA_API_KEY: "k" };
  assert.notEqual(modelsFor("coder", cloud)[0].split("-")[0], modelsFor("reviewer", cloud)[0].split("-")[0]);
});

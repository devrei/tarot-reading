import assert from "node:assert/strict";
import { test } from "node:test";

import { checkChange } from "../scripts/pr-rules.js";

const file = (path, added = 1, deleted = 0) => ({ path, added: String(added), deleted: String(deleted) });
const run = (files, branch = "agent/task-1", addedLines = []) => checkChange({ files, addedLines, branch });

test("a small agent change with a test passes", () => {
  const result = run([file("public/js/tones.js", 20), file("test/tones.test.js", 10)]);
  assert.equal(result.agent, true);
  assert.deepEqual(result.errors, []);
});

test("agents may not touch protected files", () => {
  for (const path of [".github/workflows/checks.yml", "scripts/pr-rules.js", "server/prompt.js", "package.json", "test/safety/voice.test.js", "public/data/agent-runs.json"]) {
    const { errors } = run([file(path)]);
    assert.match(errors.join(), /R6/, path);
  }
  assert.deepEqual(run([file("server/promptish.js"), file("test/x.test.js")]).errors, []);
});

test("agent changes over 400 lines outside test/ fail; tests do not count", () => {
  assert.match(run([file("public/css/page.css", 300, 101)]).errors.join(), /R1\.3/);
  assert.deepEqual(run([file("public/css/page.css", 300), file("test/a.test.js", 900)]).errors, []);
  assert.deepEqual(run([file("public/cards/m1.jpg", "-", "-")]).errors, []);
});

test("agent code changes need a test change", () => {
  assert.match(run([file("server/readers/ollama.js")]).errors.join(), /R2\.2/);
  assert.deepEqual(run([file("public/css/page.css")]).errors, []);
});

test("branches from coding agents get the agent rules", () => {
  for (const branch of ["agent/x", "copilot/fix-1", "claude/add-tone", "codex/task"]) {
    assert.equal(run([file("package.json")], branch).agent, true, branch);
  }
});

test("human branches get warnings instead of errors, except for secrets", () => {
  const result = run([file("package.json"), file("server/index.js")], "main");
  assert.equal(result.agent, false);
  assert.deepEqual(result.errors, []);
  assert.equal(result.warnings.length, 2);
});

test("secrets fail on every branch; placeholders do not", () => {
  const key = "sk-or-v1-" + "a1".repeat(32);
  const secret = [{ path: "README.md", text: `OPENROUTER_API_KEY=${key}` }];
  assert.match(run([file("README.md")], "main", secret).errors.join(), /R4\.1/);
  const placeholder = [{ path: ".env.example", text: "OPENROUTER_API_KEY=sk-or-v1-..." }];
  assert.deepEqual(run([file("README.md")], "main", placeholder).errors, []);
});

import assert from "node:assert/strict";
import { test } from "node:test";

import { classifyComment, outcome, parseFooter, parsePullBody } from "../scripts/agent-record.js";

const FOOTER = "\n\n---\n<sub>Agents · models: glm-5.4, kimi-k3 · 10 steps · 159,475 tokens · [run log](https://github.com/o/r/actions/runs/123)</sub>";

test("the agents' footer is read into models, steps, tokens and the run link", () => {
  assert.deepEqual(parseFooter(`Plan…${FOOTER}`), {
    models: ["glm-5.4", "kimi-k3"], steps: 10, tokens: 159475, runUrl: "https://github.com/o/r/actions/runs/123",
  });
  assert.deepEqual(parseFooter("<sub>Agents · models: none · 0 steps · 0 tokens</sub>"), { models: [], steps: 0, tokens: 0, runUrl: null });
  assert.equal(parseFooter("an ordinary comment"), null);
});

test("agent comments are told apart: plan, refusal, other stops", () => {
  assert.deepEqual(classifyComment(`<!-- agent-plan -->\n## Plan${FOOTER}`), { kind: "plan" });
  assert.deepEqual(
    classifyComment(`The agents stopped: the planner refused the task.\n\n> Breaks R3.1.\n\nA person needs to look at this issue.${FOOTER}`),
    { kind: "refused", reason: "Breaks R3.1." },
  );
  assert.deepEqual(
    classifyComment(`The agents stopped: the planner refused the task.\n\nA person needs to look at this issue.${FOOTER}`),
    { kind: "refused", reason: "the planner refused the task." },
  );
  assert.deepEqual(
    classifyComment(`The agents stopped: no plan was found. Add the \`agent\` label first.\n\nA person needs to look at this issue.${FOOTER}`),
    { kind: "stopped", reason: "no plan was found. Add the `agent` label first." },
  );
  assert.equal(classifyComment("**Note from the maintainer**"), null);
});

test("a pull request body gives the review verdict and the check result", () => {
  assert.deepEqual(parsePullBody("## Automated checks\n\nPassed, run by…\n\n## Agent review: approved\n"), { review: "approved", checks: "passed" });
  assert.deepEqual(parsePullBody("## Automated checks\n\n**Failed**, run by…\n\n## Agent review: changes requested"), { review: "changes requested", checks: "failed" });
  assert.deepEqual(parsePullBody(""), { review: null, checks: null });
});

test("each task ends in one plain outcome", () => {
  assert.equal(outcome({ state: "closed", pull: { merged: true }, events: [] }), "merged");
  assert.equal(outcome({ state: "closed", stateReason: "not_planned", pull: null, events: [{ kind: "refused" }] }), "refused");
  assert.equal(outcome({ state: "closed", stateReason: "not_planned", pull: null, events: [] }), "not planned");
  assert.equal(outcome({ state: "open", pull: { merged: false }, events: [] }), "open pull request");
  assert.equal(outcome({ state: "open", pull: null, events: [] }), "open");
});

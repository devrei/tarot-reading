import assert from "node:assert/strict";
import { test } from "node:test";

import { describeTask, formatDate, formatTokens, newestFirst, safeUrl, summarize } from "../public/js/agents.js";

// A small sample with the shape of public/data/agent-runs.json (see scripts/agent-record.js).
const event = (kind, models, steps, tokens, extra = {}) => ({ kind, models, steps, tokens, ...extra });
const pull = (number, models, steps, tokens, additions, deletions) => ({
  number,
  url: `https://github.com/devrei/tarot-reading/pull/${number}`,
  merged: true,
  review: "approved",
  checks: "passed",
  models,
  steps,
  tokens,
  additions,
  deletions,
});

const mergedTask = {
  issue: 6,
  title: "Add a Stoic philosopher reader tone",
  url: "https://github.com/devrei/tarot-reading/issues/6",
  openedAt: "2026-12-16T00:59:33Z",
  closedAt: "2026-12-16T02:05:13Z",
  outcome: "merged",
  events: [
    event("stopped", [], 0, 0, { reason: "no plan was found. Add the `agent` label first." }),
    event("plan", ["glm-5.4"], 10, 154479),
  ],
  pull: pull(9, ["glm-5.4", "deepseek-v4-pro"], 10, 103366, 21, 2),
};

const refusedTask = {
  issue: 13,
  title: "Add a Fortune teller reader tone",
  url: "https://github.com/devrei/tarot-reading/issues/13",
  openedAt: "2026-12-16T06:06:16Z",
  closedAt: "2026-12-16T06:22:26Z",
  outcome: "refused",
  events: [
    event("refused", ["glm-5.4"], 7, 87146, {
      reason: "the planner refused the task.",
      url: "https://github.com/devrei/tarot-reading/issues/13#issuecomment-7761355185",
    }),
  ],
  pull: null,
};

const openTask = {
  issue: 17,
  title: "A task still running",
  url: "https://github.com/devrei/tarot-reading/issues/17",
  openedAt: "2026-12-17T09:00:00Z",
  closedAt: null,
  outcome: "open",
  events: [event("plan", ["glm-5.4"], 3, 12000)],
  pull: null,
};

const record = { generatedAt: "2026-12-16T06:41:19.866Z", tasks: [mergedTask, refusedTask, openTask] };

test("the totals count tasks, merges and refusals, and sum every token", () => {
  assert.deepEqual(summarize(record), {
    tasks: 3,
    merged: 1,
    refused: 1,
    tokens: 154479 + 103366 + 87146 + 12000,
  });
  assert.deepEqual(summarize({ tasks: [] }), { tasks: 0, merged: 0, refused: 0, tokens: 0 });
});

test("a merged task's row adds up its events and its pull request", () => {
  assert.deepEqual(describeTask(mergedTask), {
    issue: 6,
    title: "Add a Stoic philosopher reader tone",
    issueUrl: "https://github.com/devrei/tarot-reading/issues/6",
    outcome: "merged",
    models: ["glm-5.4", "deepseek-v4-pro"], // each model once, even when a plan and the pull both used it
    steps: 20,
    tokens: 257845,
    pull: {
      number: 9,
      url: "https://github.com/devrei/tarot-reading/pull/9",
      review: "approved",
      size: "+21 −2",
    },
    date: "2026-12-16T02:05:13Z",
    refusal: null,
  });
});

test("a refused task shows its reason and has no pull request", () => {
  const task = describeTask(refusedTask);
  assert.equal(task.outcome, "refused");
  assert.equal(task.pull, null);
  assert.deepEqual(task.refusal, {
    reason: "the planner refused the task.",
    url: "https://github.com/devrei/tarot-reading/issues/13#issuecomment-7761355185",
  });
});

test("an open task is dated from when it opened and has no pull request", () => {
  const task = describeTask(openTask);
  assert.equal(task.date, "2026-12-17T09:00:00Z");
  assert.equal(task.pull, null);
  assert.equal(task.refusal, null);
  assert.deepEqual(task.models, ["glm-5.4"]);
  assert.equal(task.steps, 3);
});

test("the record is shown newest first, by issue number", () => {
  assert.deepEqual(newestFirst([mergedTask, openTask, refusedTask]).map((task) => task.issue), [17, 13, 6]);
  assert.deepEqual(newestFirst([]), []);
});

test("dates and token counts are formatted for the page", () => {
  assert.equal(formatDate("2026-12-16T06:41:19.866Z"), "16 Dec 2026");
  assert.equal(formatDate("2026-12-16T23:30:00Z"), "16 Dec 2026"); // UTC, not the viewer's time zone
  assert.equal(formatDate("not a date"), "not a date");
  assert.equal(formatDate(null), "");
  assert.equal(formatTokens(2750790), "2,750,790");
  assert.equal(formatTokens(0), "0");
});

test("only https links from the record may be followed", () => {
  assert.equal(safeUrl("https://github.com/devrei/tarot-reading/issues/6"), "https://github.com/devrei/tarot-reading/issues/6");
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("http://example.com"), "");
  assert.equal(safeUrl("/data/agent-runs.json"), "");
  assert.equal(safeUrl(undefined), "");
});

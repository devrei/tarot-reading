// The agent team, run from GitHub Actions when a label is added to an issue.
//
//   node scripts/agent/index.js plan  <issue>   planner posts a plan
//   node scripts/agent/index.js build <issue>   coder + reviewer open a pull request
//
// Add --local to try it on your machine: it reads the issue from GitHub but
// posts nothing and pushes nothing; comments are printed instead. Run it in a
// separate git worktree, because the coder edits files.

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { github } from "./github.js";
import { runAgent } from "./loop.js";
import { modelsFor, provider } from "./providers.js";
import { normalizeReview, ROLES } from "./roles.js";
import { makeTools } from "./tools.js";

const PLAN_MARK = "<!-- agent-plan -->";
const MAX_ROUNDS = 2;
const MAX_DIFF = 60_000;

const [command, number, ...flags] = process.argv.slice(2);
const local = flags.includes("--local");
const root = process.cwd();
const base = process.env.AGENT_BASE ?? "origin/main";
const runUrl = process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : "";
const logDir = process.env.AGENT_LOG_DIR ?? join(process.env.RUNNER_TEMP ?? tmpdir(), "agent-logs");
const log = [];

const repo = process.env.GITHUB_REPOSITORY ?? "devrei/tarot-reading";
const api = github({ repo, token: process.env.GITHUB_TOKEN });
const gh = local
  ? {
      ...api,
      comment: async (n, body) => console.log(`\n--- comment on #${n} ---\n${body}\n`),
      addLabels: async (n, labels) => console.log(`[local] would add ${labels} to #${n}`),
      removeLabel: async () => {},
      openPullRequest: async (pr) => console.log(`\n--- pull request (${pr.draft ? "draft" : "ready"}) ---\n${pr.title}\n\n${pr.body}\n`),
    }
  : api;

// Never let a token reach a comment or a log, even inside an error message.
const redact = (text) => [process.env.GITHUB_TOKEN, process.env.OPENROUTER_API_KEY]
  .filter(Boolean)
  .reduce((t, secret) => t.split(secret).join("***"), String(text));

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 }).trim();

function footer(runs) {
  const models = [...new Set(runs.flatMap((r) => r.models ?? []))].join(", ") || "none";
  const steps = runs.reduce((s, r) => s + (r.steps ?? 0), 0);
  const tokens = runs.reduce((s, r) => s + (r.tokens ?? 0), 0);
  return `\n\n---\n<sub>Agents · models: ${models} · ${steps} steps · ${tokens.toLocaleString("en")} tokens${runUrl ? ` · [run log](${runUrl})` : ""}</sub>`;
}

async function agent(role, input) {
  const spec = ROLES[role];
  const entry = { role, events: [] };
  log.push(entry);
  entry.models = modelsFor(role).slice(0, 1);
  const result = await runAgent({
    system: spec.system(root),
    prompt: spec.prompt(input),
    tools: makeTools(root, spec.tools),
    finish: spec.finish,
    models: modelsFor(role),
    maxSteps: spec.maxSteps,
    proseField: spec.proseField,
    log: entry.events,
  });
  Object.assign(entry, { ok: result.ok, steps: result.steps, models: result.models, reason: result.reason });
  console.log(`${role}: ${result.ok ? "finished" : `failed (${result.reason})`} in ${result.steps} steps with ${result.models.join(", ")}`);
  return result;
}

async function giveUp(issue, why, runs = []) {
  await gh.comment(issue.number, `The agents stopped: ${redact(why)}\n\nA person needs to look at this issue.${footer(runs)}`);
  await gh.addLabels(issue.number, ["needs-human"]);
  process.exitCode = 1; // so a stopped run shows as failed in the Actions tab
}

async function plan(issue) {
  const run = await agent("planner", { issue });
  if (!run.ok) return giveUp(issue, `the planner did not finish (${run.reason}).`, [run]);
  const { plan, refuse } = run.result;
  if (refuse?.trim()) return giveUp(issue, `the planner refused the task.\n\n> ${refuse.trim()}`, [run]);
  await gh.comment(
    issue.number,
    `${PLAN_MARK}\n## Plan\n\n${plan.trim()}\n\nAdd the \`plan-approved\` label to build it, or edit the issue and add \`agent\` again for a new plan.${footer([run])}`,
  );
  return plan;
}

async function approvedPlan(issue) {
  const comments = await gh.comments(issue.number);
  const last = comments.filter((c) => c.body.startsWith(PLAN_MARK)).at(-1);
  if (last) return last.body.replace(PLAN_MARK, "").replace(/\n---\n<sub>[\s\S]*$/, "").trim();
  if (local) return plan(issue); // locally, plan on the spot
  return null;
}

function runChecks(branch) {
  const tests = spawnSync("npm", ["test"], { cwd: root, encoding: "utf8", env: { PATH: process.env.PATH, HOME: process.env.HOME, CI: "1" } });
  const rules = spawnSync("node", ["scripts/check-pr.js", base, branch], { cwd: root, encoding: "utf8" });
  const passed = tests.status === 0 && rules.status === 0;
  const testSummary = `${tests.stdout}`.split("\n").filter((l) => /^ℹ (tests|pass|fail)|^✖/.test(l)).join("\n");
  return { passed, text: `npm test: ${tests.status === 0 ? "passed" : "FAILED"}\n${testSummary}\n\nReview rules:\n${rules.stdout.trim()}` };
}

async function build(issue) {
  const planText = await approvedPlan(issue);
  if (!planText) return giveUp(issue, "no plan was found. Remove the `agent` label and add it again for a plan, then add `plan-approved` once the plan is posted.");

  const branch = `agent/issue-${issue.number}`;
  git("checkout", "-B", branch, base);
  if (!local) {
    git("config", "user.name", "github-actions[bot]");
    git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com");
  }

  const runs = [];
  let feedback = "";
  let summary = "";
  let unsure = "";
  let checks;
  let review;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const code = await agent("coder", { issue, plan: planText, feedback });
    runs.push(code);
    if (!code.ok) return giveUp(issue, `the coder did not finish in round ${round} (${code.reason}).`, runs);
    ({ summary, unsure = "" } = code.result);

    if (!git("status", "--porcelain")) return giveUp(issue, `the coder made no changes in round ${round}.`, runs);
    git("add", "-A");
    git("commit", "-q", "-m", `${issue.title.replace(/^\[Task\]\s*/, "")} (#${issue.number})${round > 1 ? `, review round ${round}` : ""}`);

    checks = runChecks(branch);
    const diff = git("diff", `${base}...HEAD`).slice(0, MAX_DIFF);
    const rev = await agent("reviewer", { issue, diff, checks: checks.text });
    runs.push(rev);
    review = rev.ok ? normalizeReview(rev.result) : { verdict: "request_changes", problems: [{ rule: "-", detail: `The reviewer did not finish (${rev.reason}).` }] };

    console.log(`round ${round}: checks ${checks.passed ? "passed" : "failed"}, review: ${review.verdict}`);
    if (checks.passed && review.verdict === "approve") break;
    feedback = [
      checks.passed ? "" : `Automated checks failed:\n${checks.text}`,
      ...(review.problems ?? []).map((p) => `- ${p.rule}${p.file ? ` (${p.file})` : ""}: ${p.detail}`),
    ].filter(Boolean).join("\n");
  }

  const approved = checks.passed && review.verdict === "approve";
  const problems = (review.problems ?? []).map((p) => `- **${p.rule}**${p.file ? ` \`${p.file}\`` : ""}: ${p.detail}`).join("\n");
  const body = [
    `Closes #${issue.number}`,
    `## What changed\n\n${summary.trim()}`,
    unsure.trim() && `## Unsure about\n\n${unsure.trim()}`,
    `## Automated checks\n\n${checks.passed ? "Passed" : "**Failed**"}, run by the agent workflow before opening this pull request.\n\n\`\`\`\n${checks.text}\n\`\`\``,
    `## Agent review: ${review.verdict === "approve" ? "approved" : "changes requested"}\n\n${problems || "No problems found."}${review.notes ? `\n\n${review.notes}` : ""}`,
    approved ? "Ready for a human review." : `**Not approved after ${MAX_ROUNDS} rounds.** Opened as a draft for a person to take over.`,
  ].filter(Boolean).join("\n\n") + footer(runs);

  if (!local) {
    const token = process.env.GITHUB_TOKEN;
    try {
      git("push", "--force", `https://x-access-token:${token}@github.com/${repo}.git`, `HEAD:refs/heads/${branch}`);
    } catch {
      throw new Error(`git push of ${branch} failed.`); // the original message contains the token
    }
  }
  const existing = local ? null : await gh.findPullRequest(branch);
  if (existing) {
    await gh.comment(existing.number, `Updated by a new agent run.\n\n${body}`);
  } else {
    await gh.openPullRequest({ title: issue.title.replace(/^\[Task\]\s*/, ""), body, head: branch, draft: !approved });
  }
  if (!approved) await gh.addLabels(issue.number, ["needs-human"]);
}

async function main() {
  if (!["plan", "build"].includes(command) || !/^\d+$/.test(number ?? "")) {
    console.error("Usage: node scripts/agent/index.js plan|build <issue> [--local]");
    process.exit(2);
  }
  const issue = await gh.issue(number);
  console.log(`Models from ${provider().name}.`);
  try {
    if (command === "plan") await plan(issue);
    else await build(issue);
  } catch (err) {
    console.error(redact(err.stack ?? err));
    await giveUp(issue, `an error stopped the run: ${err.message.split("\n")[0]}`, log).catch(() => {});
    process.exitCode = 1;
  } finally {
    mkdirSync(logDir, { recursive: true });
    const file = join(logDir, `issue-${number}-${command}-${Date.now()}.json`);
    writeFileSync(file, redact(JSON.stringify(log, null, 2)));
    console.log(`Log: ${file}`);
  }
}

main();

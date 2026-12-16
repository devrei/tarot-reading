// Builds public/data/agent-runs.json: the record of every agent task, read
// from GitHub (issues labelled `agent`, the agents' comments, their pull
// requests and workflow runs). Nothing in it is typed by hand.
//
//   node scripts/agent-record.js            # GITHUB_TOKEN optional (rate limits)
//
// Rerun it after a merge, then commit the JSON.

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = process.env.GITHUB_REPOSITORY ?? "devrei/tarot-reading";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../public/data/agent-runs.json");
const PLAN_MARK = "<!-- agent-plan -->";

/** Reads the footer the agents put under every comment and pull request. */
export function parseFooter(text) {
  const m = /<sub>Agents · models: ([^·]+) · (\d+) steps · ([\d,]+) tokens(?: · \[run log\]\(([^)]+)\))?<\/sub>/.exec(text ?? "");
  if (!m) return null;
  const models = m[1].trim() === "none" ? [] : m[1].split(",").map((s) => s.trim()).filter(Boolean);
  return { models, steps: Number(m[2]), tokens: Number(m[3].replaceAll(",", "")), runUrl: m[4] ?? null };
}

/** What kind of agent comment this is, and why it stopped if it did. */
export function classifyComment(body) {
  if (body.startsWith(PLAN_MARK)) return { kind: "plan" };
  const stop = /^The agents stopped: ([\s\S]*?)\n\nA person needs to look at this issue\./.exec(body);
  if (stop) {
    const reason = stop[1].trim();
    if (!/planner refused/.test(reason)) return { kind: "stopped", reason: reason.split("\n")[0] };
    // A refusal quotes the planner's own first line ("> …"); that says why, so it is the reason shown.
    const quoted = /^> (.+)$/m.exec(reason);
    return { kind: "refused", reason: quoted ? quoted[1].trim() : reason.split("\n")[0] };
  }
  return null;
}

/** The agent review verdict and check result written into a pull request body. */
export function parsePullBody(body) {
  const review = /## Agent review: (approved|changes requested)/.exec(body ?? "");
  const checks = /## Automated checks\n\n(Passed|\*\*Failed\*\*)/.exec(body ?? "");
  return {
    review: review ? (review[1] === "approved" ? "approved" : "changes requested") : null,
    checks: checks ? (checks[1] === "Passed" ? "passed" : "failed") : null,
  };
}

/** One word for how the task ended. */
export function outcome({ state, stateReason, pull, events }) {
  if (pull?.merged) return "merged";
  if (events.some((e) => e.kind === "refused")) return "refused";
  if (state === "closed" && stateReason === "not_planned") return "not planned";
  if (pull) return "open pull request";
  return state === "open" ? "open" : "closed";
}

async function fetchJson(path) {
  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    headers: { Accept: "application/vnd.github+json", ...(token && { Authorization: `Bearer ${token}` }) },
  });
  if (!res.ok) throw new Error(`GitHub ${path}: ${res.status}`);
  return res.json();
}

async function runTiming(runUrl) {
  const id = /\/actions\/runs\/(\d+)/.exec(runUrl ?? "")?.[1];
  if (!id) return {};
  const run = await fetchJson(`/actions/runs/${id}`).catch(() => null);
  if (!run) return {};
  const minutes = (Date.parse(run.updated_at) - Date.parse(run.run_started_at ?? run.created_at)) / 60_000;
  return { startedAt: run.run_started_at ?? run.created_at, minutes: Math.round(minutes * 10) / 10 };
}

async function main() {
  const issues = (await fetchJson("/issues?state=all&labels=agent&per_page=100")).filter((i) => !i.pull_request);
  const pulls = await fetchJson("/pulls?state=all&per_page=100");
  const tasks = [];

  for (const issue of issues.sort((a, b) => a.number - b.number)) {
    const events = [];
    for (const c of await fetchJson(`/issues/${issue.number}/comments?per_page=100`)) {
      if (c.user.login !== "github-actions[bot]") continue;
      const kind = classifyComment(c.body);
      const footer = parseFooter(c.body);
      if (!kind || !footer) continue;
      events.push({ ...kind, at: c.created_at, url: c.html_url, ...footer, ...(await runTiming(footer.runUrl)) });
    }

    const pr = pulls.find((p) => p.head.ref === `agent/issue-${issue.number}`);
    let pull = null;
    if (pr) {
      const footer = parseFooter(pr.body);
      pull = {
        number: pr.number,
        url: pr.html_url,
        merged: Boolean(pr.merged_at),
        mergedAt: pr.merged_at,
        draft: pr.draft,
        ...parsePullBody(pr.body),
        ...(footer ?? {}),
        ...(footer ? await runTiming(footer.runUrl) : {}),
      };
      const files = await fetchJson(`/pulls/${pr.number}/files?per_page=100`);
      pull.files = files.length;
      pull.additions = files.reduce((s, f) => s + f.additions, 0);
      pull.deletions = files.reduce((s, f) => s + f.deletions, 0);
    }

    tasks.push({
      issue: issue.number,
      title: issue.title.replace(/^\[Task\]\s*/, ""),
      url: issue.html_url,
      openedAt: issue.created_at,
      closedAt: issue.closed_at,
      outcome: outcome({ state: issue.state, stateReason: issue.state_reason, pull, events }),
      events,
      pull,
    });
  }

  const record = { repository: REPO, generatedAt: new Date().toISOString(), tasks };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(record, null, 2) + "\n");
  console.log(`Wrote ${tasks.length} tasks to ${OUT}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

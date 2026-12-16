// The automated part of REVIEW_RULES.md, as pure functions so they can be
// tested. scripts/check-pr.js feeds them a pull request's diff.
//
// Agent pull requests (branches starting with one of AGENT_BRANCH_PREFIXES)
// get every rule.
// Human pull requests get the secret scan as an error and the rest as
// warnings, so a person can still change protected files on purpose.

// Our own agents use agent/; the others are the defaults of Copilot, Claude Code and Codex.
export const AGENT_BRANCH_PREFIXES = ["agent/", "copilot/", "claude/", "codex/"];
export const MAX_CHANGED_LINES = 400;

// R6: files only a human may change.
export const PROTECTED = [
  ".github/",
  "scripts/",
  "test/safety/",
  "public/data/", // the agents' own track record
  "AGENTS.md",
  "REVIEW_RULES.md",
  "server/prompt.js",
  "server/config.js",
  "package.json",
  "LICENSE",
  ".env.example",
  ".gitignore",
];

// R4.1: shapes of real credentials. Placeholders like "sk-or-v1-..." do not match.
const SECRET_PATTERNS = [
  /sk-or-v1-[a-f0-9]{32,}/i, // OpenRouter
  /\bsk-[A-Za-z0-9_-]{32,}/, // OpenAI-style
  /\bgh[pousr]_[A-Za-z0-9]{30,}/, // GitHub tokens
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/, // AWS access key
];

const isProtected = (path) => PROTECTED.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p));
const isTest = (path) => path.startsWith("test/");
const isCode = (path) => /^(public\/js|server)\/.*\.js$/.test(path);

/**
 * Checks a change against the automated rules.
 *
 *   files       [{ path, added, deleted }] from `git diff --numstat`
 *   addedLines  [{ path, text }] every added line
 *   branch      the pull request's branch name
 *
 * Returns { agent, errors: [...], warnings: [...] }; each entry names its rule.
 */
export function checkChange({ files, addedLines, branch }) {
  const agent = AGENT_BRANCH_PREFIXES.some((p) => branch.startsWith(p));
  const errors = [];
  const warnings = [];
  const agentRule = (message) => (agent ? errors : warnings).push(message);

  for (const { path, text } of addedLines) {
    if (SECRET_PATTERNS.some((p) => p.test(text))) errors.push(`R4.1 Possible secret added in ${path}.`);
  }

  for (const { path } of files.filter((f) => isProtected(f.path))) {
    agentRule(`R6 Protected file changed: ${path}. Only a human may change it.`);
  }

  // Binary files report "-" for line counts; they do not count toward the limit.
  const changed = files
    .filter((f) => !isTest(f.path))
    .reduce((sum, f) => sum + (Number(f.added) || 0) + (Number(f.deleted) || 0), 0);
  if (changed > MAX_CHANGED_LINES) {
    agentRule(`R1.3 ${changed} changed lines outside test/ (limit ${MAX_CHANGED_LINES}). Split the work.`);
  }

  const codeChanged = files.some((f) => isCode(f.path));
  const testsChanged = files.some((f) => isTest(f.path));
  if (codeChanged && !testsChanged) {
    agentRule("R2.2 Code in public/js/ or server/ changed, but no test in test/ did.");
  }

  return { agent, errors: [...new Set(errors)], warnings };
}

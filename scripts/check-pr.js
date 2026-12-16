// Runs the automated review rules on the current branch's changes.
//
//   node scripts/check-pr.js <base-ref> [branch-name]
//
// In GitHub Actions the base is the pull request's target and the branch is
// its head. Locally: `node scripts/check-pr.js origin/main agent/my-task`.
// Exits with 1 when any rule fails, so the pull request cannot merge.

import { execFileSync } from "node:child_process";

import { checkChange } from "./pr-rules.js";

const [base = "origin/main", branch = currentBranch()] = process.argv.slice(2);

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 });
}

function currentBranch() {
  return git("rev-parse", "--abbrev-ref", "HEAD").trim();
}

// Changes since the branch left `base` (three dots: ignore later commits on base).
const range = `${base}...HEAD`;

const files = git("diff", "--numstat", range)
  .split("\n")
  .filter(Boolean)
  .map((line) => {
    const [added, deleted, path] = line.split("\t");
    return { path, added, deleted };
  });

const addedLines = [];
let path = "";
for (const line of git("diff", "--unified=0", "--no-color", range).split("\n")) {
  if (line.startsWith("+++ ")) path = line.replace(/^\+\+\+ (b\/)?/, "");
  else if (line.startsWith("+") && !line.startsWith("+++")) addedLines.push({ path, text: line.slice(1) });
}

const { agent, errors, warnings } = checkChange({ files, addedLines, branch });

console.log(`Checked ${files.length} changed files on ${branch} (${agent ? "agent" : "human"} rules).`);
for (const w of warnings) console.log(`warning: ${w}`);
for (const e of errors) console.log(`error:   ${e}`);
if (errors.length) {
  console.log("\nSee REVIEW_RULES.md for each rule.");
  process.exit(1);
}
console.log("All automated review rules pass.");

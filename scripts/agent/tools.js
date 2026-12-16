// The tools an agent may call, and nothing more. Every path is checked:
// nothing outside the repository, nothing in .git, no .env files, and no
// writes to the protected files in REVIEW_RULES.md (R6).

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";

import { PROTECTED } from "../pr-rules.js";

const MAX_READ_LINES = 400;
const MAX_FILE_BYTES = 100_000;

const isProtected = (path) => PROTECTED.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p));

/** Turns a path from the model into a path inside `root`, or throws. */
export function safePath(root, path, { write = false } = {}) {
  if (typeof path !== "string" || !path.trim()) throw new Error("A path is required.");
  const full = resolve(root, path.replace(/^\/+/, ""));
  const rel = relative(root, full);
  if (rel.startsWith("..") || isAbsolute(rel)) throw new Error(`${path} is outside the repository.`);
  if (rel === ".git" || rel.startsWith(".git/") || rel.startsWith("node_modules")) throw new Error(`${path} is off limits.`);
  if (/(^|\/)\.env($|\.)/.test(rel) && rel !== ".env.example") throw new Error(`${path} is off limits.`);
  if (write && isProtected(rel)) throw new Error(`${rel} is protected (REVIEW_RULES.md R6). Only a human may change it.`);
  return { full, rel };
}

// Tests run code the agent wrote, so they get no secrets: only what Node needs.
function cleanEnv() {
  const { PATH, HOME, TMPDIR, LANG } = process.env;
  return Object.fromEntries(Object.entries({ PATH, HOME, TMPDIR, LANG, CI: "1" }).filter(([, v]) => v));
}

// Models often paste read_file's "12\t" line numbers into old_text.
export function stripLineNumbers(text) {
  const lines = text.split("\n");
  return lines.every((l) => /^\d+\t/.test(l) || l === "") ? lines.map((l) => l.replace(/^\d+\t/, "")).join("\n") : text;
}

/** Says where `wanted` stops matching `text`, so the model can fix its copy. */
export function firstDifference(text, wanted) {
  let lo = 0;
  let hi = wanted.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (text.includes(wanted.slice(0, mid))) lo = mid;
    else hi = mid - 1;
  }
  if (lo === 0) return "Not even the first characters of old_text are in the file.";
  const at = text.indexOf(wanted.slice(0, lo)) + lo;
  const show = (t) => JSON.stringify(t.slice(0, 40));
  return `old_text matches the file for its first ${lo} characters, ending ${show(wanted.slice(Math.max(0, lo - 30), lo))}. ` +
    `After that the file has ${show(text.slice(at))} but old_text has ${show(wanted.slice(lo))}.`;
}

const tool = (name, description, properties, required = Object.keys(properties)) => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required } },
});

const str = (description) => ({ type: "string", description });

export const DEFINITIONS = {
  list_files: tool("list_files", "List files in the repository, optionally under one folder.", { folder: str("e.g. public/js; empty for all") }, []),
  read_file: tool("read_file", `Read a file with line numbers, at most ${MAX_READ_LINES} lines at a time.`, {
    path: str("path from the repository root"),
    start: { type: "integer", description: "first line, from 1" },
  }, ["path"]),
  search: tool("search", "Search tracked files with a regular expression (git grep). Returns matching lines.", { pattern: str("regular expression") }),
  write_file: tool("write_file", "Create a new file. To change a file that exists, use replace_in_file.", { path: str("path"), content: str("the content") }),
  replace_in_file: tool("replace_in_file", "Replace text that occurs exactly once in a file. Copy old_text exactly from the file, without the line numbers read_file shows, and keep it short: a line or two that is unique. To add after something, replace that line with itself plus the new lines.", {
    path: str("path"),
    old_text: str("exact text to replace"),
    new_text: str("replacement"),
  }),
  run_tests: tool("run_tests", "Run npm test and return the end of its output.", {}),
};

/** Builds the tool handlers for one run. `allow` names the tools this role may use. */
export function makeTools(root, allow) {
  const handlers = {
    list_files({ folder = "" }) {
      const out = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" });
      const prefix = folder.replace(/^\/+|\/+$/g, "");
      const files = out.split("\n").filter((f) => f && (!prefix || f.startsWith(prefix + "/")) && !f.startsWith("public/cards/"));
      return files.join("\n") || "No files.";
    },
    read_file({ path, start = 1 }) {
      const { full, rel } = safePath(root, path);
      if (!existsSync(full)) return `${rel} does not exist.`;
      const lines = readFileSync(full, "utf8").split("\n");
      const from = Math.max(1, Number(start) || 1);
      const part = lines.slice(from - 1, from - 1 + MAX_READ_LINES);
      const more = from - 1 + MAX_READ_LINES < lines.length ? `\n… ${lines.length} lines in all; read on with start=${from + MAX_READ_LINES}.` : "";
      return part.map((l, i) => `${from + i}\t${l}`).join("\n") + more;
    },
    search({ pattern }) {
      const out = spawnSync("git", ["grep", "-n", "-I", "-E", "-e", pattern, "--", ".", ":!public/cards"], { cwd: root, encoding: "utf8" });
      const lines = out.stdout.split("\n").filter(Boolean);
      return lines.slice(0, 80).join("\n") + (lines.length > 80 ? `\n… ${lines.length - 80} more` : "") || "No matches.";
    },
    write_file({ path, content }) {
      const { full, rel } = safePath(root, path, { write: true });
      // Rewriting a whole file invites silent changes elsewhere in it (a run
      // once "tidied" the safety patterns this way), so changes go through
      // replace_in_file, one visible edit at a time.
      if (existsSync(full)) return `${rel} already exists. Use replace_in_file to change it.`;
      if (Buffer.byteLength(content) > MAX_FILE_BYTES) throw new Error("File too large.");
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
      return `Wrote ${rel}.`;
    },
    replace_in_file({ path, old_text, new_text }) {
      const { full, rel } = safePath(root, path, { write: true });
      if (!existsSync(full)) return `${rel} does not exist.`;
      const text = readFileSync(full, "utf8");
      old_text = stripLineNumbers(old_text ?? "");
      new_text = stripLineNumbers(new_text ?? "");
      const count = old_text ? text.split(old_text).length - 1 : 0;
      if (count === 0) return `old_text is not in ${rel}. ${firstDifference(text, old_text)} Copy the text exactly, or use a shorter old_text.`;
      if (count > 1) return `old_text occurs ${count} times in ${rel}; it must occur exactly once. Include a nearby line to make it unique.`;
      writeFileSync(full, text.replace(old_text, () => new_text));
      return `Updated ${rel}.`;
    },
    run_tests() {
      const out = spawnSync("npm", ["test"], { cwd: root, encoding: "utf8", env: cleanEnv(), timeout: 180_000 });
      const text = `${out.stdout}${out.stderr}`.split("\n").slice(-80).join("\n");
      return `${out.status === 0 ? "PASSED" : "FAILED"}\n${text}`;
    },
  };

  return {
    definitions: allow.map((name) => DEFINITIONS[name]),
    async run(name, args) {
      if (!allow.includes(name)) return `There is no tool called ${name}. Your tools are: ${allow.join(", ")}, and finish when you are done.`;
      try {
        return String(await handlers[name](args ?? {}));
      } catch (err) {
        return `Error: ${err.message}`;
      }
    },
  };
}

// The "How it's built" page (/agents.html). The flow every change follows is
// written in the page itself; the record of every agent task is read from
// /data/agent-runs.json, which scripts/agent-record.js builds from GitHub,
// and the lessons from /data/agent-lessons.json. Every number, name and
// lesson shown comes from those files, and goes into the page as text only,
// so nothing in them can turn into HTML.

/** Sums one field (steps or tokens) over a task's events and its pull request. */
function tally(task, field) {
  const events = (task.events ?? []).reduce((sum, event) => sum + (event[field] ?? 0), 0);
  return events + (task.pull?.[field] ?? 0);
}

/** The models a task used, each once, in order of first use. */
function modelsUsed(task) {
  const used = [...(task.events ?? []).flatMap((event) => event.models ?? []), ...(task.pull?.models ?? [])];
  return [...new Set(used)];
}

/**
 * One task as a row of the record shows it. `pull` is null when no pull request
 * was opened, `refusal` holds the reason and its comment when the task was
 * refused, and `date` is when the task closed, or opened if it is still open.
 */
export function describeTask(task) {
  const events = task.events ?? [];
  const pull = task.pull ?? null;
  const refused = events.find((event) => event.kind === "refused");
  return {
    issue: task.issue,
    title: task.title,
    issueUrl: task.url,
    outcome: task.outcome,
    models: modelsUsed(task),
    steps: tally(task, "steps"),
    tokens: tally(task, "tokens"),
    pull: pull
      ? {
          number: pull.number,
          url: pull.url,
          review: pull.review,
          size: `+${pull.additions ?? 0} −${pull.deletions ?? 0}`,
        }
      : null,
    date: task.closedAt ?? task.openedAt,
    refusal: refused ? { reason: refused.reason, url: refused.url } : null,
  };
}

/** The totals above the table; tokens are summed over every event and pull request. */
export function summarize(record) {
  const tasks = record?.tasks ?? [];
  return {
    tasks: tasks.length,
    merged: tasks.filter((task) => task.outcome === "merged").length,
    refused: tasks.filter((task) => task.outcome === "refused").length,
    tokens: tasks.reduce((sum, task) => sum + describeTask(task).tokens, 0),
  };
}

/** Newest first: issues are numbered as they arrive, so the highest number is the latest task. */
export function newestFirst(tasks) {
  return [...tasks].sort((a, b) => (b.issue ?? 0) - (a.issue ?? 0));
}

/** "16 Dec 2026" in UTC, so every visitor sees the date the record has; other text is shown as given. */
export function formatDate(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "2,750,790": thousands separated, as the agents' own footers write token counts. */
export function formatTokens(count) {
  return (Number(count) || 0).toLocaleString("en-US");
}

/** The address only when it is an https URL, so the record cannot point the page anywhere else. */
export function safeUrl(url) {
  try {
    const { protocol, href } = new URL(url);
    return protocol === "https:" ? href : "";
  } catch {
    return "";
  }
}

/** True only for a plain short or full hash: 7–40 lower-case hex characters, nothing else around it. */
export function isCommitHash(commit) {
  return typeof commit === "string" && /^[0-9a-f]{7,40}$/.test(commit);
}

/** The commit's address on GitHub; "" without a repository or when `commit` is not a plain hash. */
export function commitUrl(repository, commit) {
  return typeof repository === "string" && repository && isCommitHash(commit)
    ? `https://github.com/${repository}/commit/${commit}`
    : "";
}

/**
 * One lesson as the page shows it. `date` is formatted and `commitUrl` is the
 * link to the fix, or "" when the commit is not a plain hash; a missing field is "".
 */
export function describeLesson(lesson, repository) {
  return {
    date: formatDate(lesson?.date),
    where: lesson?.where ?? "",
    happened: lesson?.happened ?? "",
    changed: lesson?.changed ?? "",
    commit: lesson?.commit ?? "",
    commitUrl: commitUrl(repository, lesson?.commit),
  };
}

/** A link when the address is safe, otherwise just the text. */
function appendLink(parent, text, url) {
  const href = safeUrl(url);
  if (!href) {
    parent.append(text);
    return;
  }
  const link = document.createElement("a");
  link.href = href;
  link.textContent = text;
  parent.append(link);
}

/** An element holding text only; nothing from the record is parsed as HTML. */
function textElement(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text ?? "";
  if (className) el.className = className;
  return el;
}

/** One row of the record table. */
function taskRow(task) {
  const row = document.createElement("tr");

  const issue = document.createElement("th");
  issue.scope = "row";
  appendLink(issue, `#${task.issue} ${task.title}`, task.issueUrl);
  row.append(issue);

  const outcome = textElement("td", task.outcome);
  if (task.refusal) {
    const reason = document.createElement("span");
    reason.className = "refusal";
    appendLink(reason, task.refusal.reason, task.refusal.url);
    outcome.append(reason);
  }
  row.append(outcome);

  row.append(textElement("td", task.models.join(", ")));
  row.append(textElement("td", task.steps));
  row.append(textElement("td", formatTokens(task.tokens)));

  const pull = document.createElement("td");
  if (task.pull) {
    appendLink(pull, `#${task.pull.number}`, task.pull.url);
    pull.append(` · ${[task.pull.review, task.pull.size].filter(Boolean).join(" · ")}`);
  }
  row.append(pull);

  row.append(textElement("td", formatDate(task.date)));
  return row;
}

/** Fills the "Record updated" line, the totals and one row per task. */
function showRecord(record) {
  document.getElementById("record-updated").textContent = `Record updated ${formatDate(record.generatedAt)}.`;

  const totals = summarize(record);
  const list = document.getElementById("record-totals");
  for (const [label, value] of [
    ["Tasks", totals.tasks],
    ["Merged", totals.merged],
    ["Refused", totals.refused],
    ["Tokens", formatTokens(totals.tokens)],
  ]) {
    const group = document.createElement("div");
    group.append(textElement("dt", label), textElement("dd", value));
    list.append(group);
  }

  const rows = document.getElementById("record-rows");
  for (const task of newestFirst(record.tasks ?? [])) rows.append(taskRow(describeTask(task)));
}

/** Reads the record and fills the page; if it cannot be read, says so above the empty table. */
async function loadRecord() {
  try {
    const response = await fetch("/data/agent-runs.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    showRecord(await response.json());
  } catch {
    document.getElementById("record-updated").textContent = "The record could not be loaded.";
  }
}

/** One lesson as a list item: when and where, what happened, what changed, and the fix commit. */
function lessonItem(lesson, repository) {
  const item = document.createElement("li");
  const described = describeLesson(lesson, repository);

  item.append(textElement("p", [described.date, described.where].filter(Boolean).join(" · "), "lesson-when"));

  const happened = document.createElement("p");
  happened.append(textElement("strong", "What happened: "), described.happened);
  item.append(happened);

  const changed = document.createElement("p");
  changed.append(textElement("strong", "What changed: "), described.changed);
  item.append(changed);

  if (described.commit) {
    const commit = document.createElement("p");
    commit.append(textElement("strong", "Fix commit: "));
    appendLink(commit, described.commit, described.commitUrl);
    item.append(commit);
  }
  return item;
}

/** Puts the JSON's note above the list, then one item per lesson in the order the file gives them. */
function showLessons(data) {
  document.getElementById("lessons-note").textContent = data?.note ?? "";
  const list = document.getElementById("lessons");
  for (const lesson of data?.lessons ?? []) list.append(lessonItem(lesson, data?.repository));
}

/** Reads the lessons and fills the section; if they cannot be read, says so in place of the note. */
async function loadLessons() {
  try {
    const response = await fetch("/data/agent-lessons.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    showLessons(await response.json());
  } catch {
    document.getElementById("lessons-note").textContent = "The lessons could not be loaded.";
  }
}

// The tests import the functions above without a page, so the files are only
// loaded when the page is there. Each is loaded on its own, so one failing
// file leaves the rest of the page working.
if (typeof document !== "undefined") {
  if (document.getElementById("record")) loadRecord();
  if (document.getElementById("lessons")) loadLessons();
}

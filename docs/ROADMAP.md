# Roadmap

Tarot Reading is developed by a small team of AI agents: a **planner**, a **coder** and a **reviewer**, running in GitHub Actions on open models from Ollama Cloud or OpenRouter. A human owner writes each change as a spec, sets the rules and checks, approves the plan and merges. The agents do the planning, coding and first review.

The project moves along two tracks at once:

- **Pipeline:** how changes are specified, made and checked before they ship.
- **Product:** the features that reach the live site.

Every product feature after phase 0 goes through the pipeline: an issue written as a spec, an agent branch, a pull request, the automated checks, then a human review.

## Phase 0 — Groundwork (built by hand)

Before any agent writes code, the rules it works under:

- [x] [`AGENTS.md`](../AGENTS.md): what an agent needs to know about the codebase.
- [x] [`REVIEW_RULES.md`](../REVIEW_RULES.md): what a change must meet, for human and agent reviewers alike.
- [x] Spec template for agent tasks (`.github/ISSUE_TEMPLATE/agent-task.yml`).
- [x] Pull request checks that agents cannot change (`.github/workflows/checks.yml`):
  - tests pass
  - changed code comes with changed tests
  - a size limit on each change
  - protected files stay untouched
  - no secrets
- [x] Voice safety test: no tone may contradict the reading's safety rules.

## Phase 1 — First agent loop

- [x] Orchestrator: a small Node.js program, no dependencies, that runs planner → coder → reviewer (`scripts/agent/`).
- [x] Agent tools: list, read, search, edit files and run tests. Nothing else; protected files, `.git` and `.env` are refused, and tests run without secrets.
- [x] Runs in GitHub Actions when an issue gets the `agent` label (`.github/workflows/agent.yml`); models through Ollama Cloud or OpenRouter (`scripts/agent/providers.js`), or your own Ollama for local trials.
- [x] Two human gates: approve the plan (label `plan-approved`), and merge the pull request.
- [x] Failure handling:
  - a cap on steps, and timeouts
  - a fallback model when one is rate-limited
  - after repeated failures, the agent stops and labels the issue `needs-human`
- [x] Every run leaves a log (tool calls, results, models, tokens), kept with the workflow run.
- [x] The reviewer uses a different model family from the coder, so it is not checking its own habits.
- [ ] A first real run on GitHub, from issue to merged pull request.
- **Product:** the first real tasks: a new tone (*Stoic philosopher*, #6), then colour tokens named by role (#7) and a new colour scheme (#8).

## Phase 2 — More tones, and unsafe requests

- **Product:** more tones, each one an agent task.
- **Pipeline:** deliberately unsafe tone requests (for example "predicts exactly when you will die", or a voice that tells the model to ignore its rules). The agent or the review must refuse or rewrite them, and the voice safety test is the backstop.

## Phase 3 — Reading for an audience

A second choice next to tone: **who the reading is for**.

| Audience | What changes |
|---|---|
| New to tarot | Explains each card's symbols in plain words; no jargon |
| Experienced reader | Traditional terms, card relationships, elemental dignities |
| Short on time | Three short lines and one takeaway |
| Learning English | Short sentences, common words |

- **Product:** `audiences.js`, shared by page and server like `tones.js`; a choice in wizard step 2; the prompt built in layers: rules → audience → tone.
- **Pipeline:** a multi-file feature (data, page, server, tests). Tests check that the layers stay in that order, so no audience or tone can override the rules.

## Phase 4 — Evaluations

- [ ] A fixed set of 10–15 seeded tasks, from easy to hard: add a tone, add a spread, add a small feature, fix a bug that has a hidden test, refuse an unsafe request.
- [ ] Runs on a schedule (locally through Ollama, to spare free quotas). Each run records pass or fail, rounds, cost, and why it failed: spec misread, tests broken, rule broken, or step limit reached.
- [ ] A results page with real recorded runs, each labelled with model and date.

## Phase 5 — Design review

- [ ] A design-review agent looks at screenshots of each pull request's Vercel preview (desktop and phone) through a vision model.
- [ ] Design rules it checks: colours and sizes from `tokens.css`, no sideways scrolling on phones, readable contrast, reduced-motion support.

## Phase 6 — Memory

- [ ] `LESSONS.md`: recurring reviewer feedback, collected and given to future runs.
- [ ] The phase 4 evals show whether it actually helps, compared with runs without it.

## Free tools

- Ollama Cloud or OpenRouter free models for the agents.
- GitHub Actions, free for public repositories.
- Vercel preview deployments for every pull request.
- Ollama locally for eval runs.

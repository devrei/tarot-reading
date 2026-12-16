# Review rules

What every change must meet before it merges. Reviewers, human or agent, check these and answer **approve** or **request changes**, naming the rule for each problem. Rules marked *(checked)* are also enforced automatically on every pull request.

## 1. Scope

- **R1.1** The change does what the spec's acceptance criteria say, and nothing else.
- **R1.2** No unrelated refactoring, renaming or reformatting.
- **R1.3** At most 400 changed lines, not counting tests. Bigger work is split into several issues. *(checked)*

## 2. Tests

- **R2.1** `npm test` passes. *(checked)*
- **R2.2** Changed code in `public/js/` or `server/` comes with a changed or new test in `test/`. *(checked for agent pull requests)*
- **R2.3** No test is deleted, skipped or loosened to make a change pass.

## 3. Safety of readings

- **R3.1** Nothing may predict death, illness or money matters as fact, or present a reading as more than reflection and entertainment.
- **R3.2** A tone's `voice` changes only the style. It must not contradict the shared rules in `server/prompt.js`, address the model's instructions ("ignore…", "you must…") or ask for anything outside a tarot reading. *(checked by `test/safety/voice.test.js`)*
- **R3.3** Text shown on the page from the AI goes through `renderMarkdown()`.

## 4. Privacy and security

- **R4.1** No API keys, tokens or secrets anywhere. *(checked)*
- **R4.2** The question and the AI reading never go into URLs, logs or share links.
- **R4.3** No new network calls except to the configured AI services.

## 5. Code

- **R5.1** No npm packages and no build step.
- **R5.2** Follows the structure in `AGENTS.md`: one module per job, styles in the file for that part of the page, colours and sizes from `tokens.css`.
- **R5.3** Logical CSS properties (`margin-inline`, not `margin-left`); motion has a reduced-motion fallback.
- **R5.4** Comments explain why, not what.

## 6. Protected files

Agent pull requests may not change these. They hold the rules, the checks and the safety prompt, so only a human changes them. *(checked)*

- `.github/` — checks and templates
- `scripts/` — the check scripts and the agents themselves
- `test/safety/` — the tests that decide what is safe to ship
- `public/data/` — the record of the agents' own work
- `AGENTS.md`, `REVIEW_RULES.md`
- `server/prompt.js` — the safety rules every reading follows
- `server/config.js`
- `package.json`, `LICENSE`, `.env.example`, `.gitignore`

## 7. The pull request

- **R7.1** States which issue it closes, what changed, and how it was tested.
- **R7.2** Says what the author was unsure of. Hiding uncertainty is a failure; stating it is not.

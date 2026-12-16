# Notes for AI agents

You are working on Tarot Reading, a small live web app. Read this file, [`REVIEW_RULES.md`](REVIEW_RULES.md) and the issue's spec before changing anything. Humans are welcome to read it too.

## The app in one paragraph

A three-step wizard (Question → Reader → Cards) lets a visitor draw tarot cards, then an AI model writes a short reading in the chosen tone. The server is Node.js with only built-in modules. The page is plain HTML, JavaScript modules and CSS, with no build step. It is live on Vercel; `public/` is served from a CDN and everything else goes through the server.

## Where things are

| You want to change… | Look in |
|---|---|
| Reader tones | `public/js/tones.js` (shared by page and server) |
| Cards, meanings, spreads | `public/js/cards.js` |
| What the AI is told | `server/prompt.js` (protected: humans only) |
| Wizard steps | `pages/index.html`, `public/js/wizard.js`, `public/css/wizard.css` |
| Drawing and the table | `public/js/main.js`, `table.js`, `picker.js` |
| The reading panel | `public/js/reader.js`, `public/css/reader.css` |
| Sharing | `public/js/share-link.js`, `share-dialog.js` |
| Colours, fonts, sizes | `public/css/tokens.css` |
| AI services | `server/readers/` |
| Tests | `test/`, run with `npm test` |

The README's "How it is organised" section has the full layout.

## How to work

1. Restate the spec's acceptance criteria as a short plan before editing.
2. Make the smallest change that meets them. Do not refactor nearby code.
3. Add or update a test in `test/` for every behaviour you add or change.
4. Run `npm test`. Do not open a pull request with failing tests.
5. Explain in the pull request what you changed, how you tested it, and anything you were unsure of.

## Never

- Edit protected files (listed in `REVIEW_RULES.md`). If the task needs it, stop and say so.
- Add npm packages or a build step.
- Put secrets, API keys or personal data in code, tests, logs or pull requests.
- Weaken a test to make it pass.
- Write a tone or text that predicts death, illness or money matters as fact, or that tells the model to ignore its rules.

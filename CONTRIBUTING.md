# Contributing

Thanks for taking a look. Issues and pull requests are welcome.

## Ground rules

- **No dependencies, no build step.** The server uses only Node's built-in modules, and the browser loads the files in `public/` exactly as they are. Please keep it that way.
- **`public/` is served as stored.** Anything that needs the site address (`%SITE_URL%`) belongs in `pages/`, which the server fills in.
- **Plain CSS.** Put colours and sizes in `public/css/tokens.css`, and styles in the file for that part of the page (see `public/css/main.css`). Use logical properties (`margin-inline`, `inline-size`) so the layout also works right to left.
- **Keep motion optional.** New animations need a `prefers-reduced-motion` fallback, and delayed steps should go through `later()` in `public/js/motion.js` so a new draw can cancel them.
- **Model output is untrusted.** Show it only through `renderMarkdown()` in `public/js/markdown.js`, which escapes HTML before formatting.

## Before opening a pull request

```sh
npm test
npm start   # then try Quick draw and Shuffle & pick in the browser
```

Pull requests are checked against [REVIEW_RULES.md](REVIEW_RULES.md). To run the automated part locally:

```sh
node scripts/check-pr.js origin/main
```

Add a test in `test/` for logic that can run without a browser, such as deck data, shuffling, formatting and the server's prompt and file paths.

## Ideas that fit

- More spreads (add them to `SPREADS` in `public/js/cards.js`).
- Another AI service (see "Adding a reader" in the README).
- More reader tones (see "Adding a tone" in the README).
- Translations of the card meanings.

# Tarot Reading

A small web app for drawing tarot cards and having an AI model interpret them. You can use a hosted model through [OpenRouter](https://openrouter.ai) or a model on your own computer through [Ollama](https://ollama.com).

It has no dependencies and no build step: a Node.js server using only built-in modules, plain HTML, JavaScript modules and CSS.

![A three-card reading by the Stoic philosopher tone (local Ollama, gpt-oss:20b), below the cards](docs/screenshots/reading.jpg)

## Features

- **A three-step wizard:** your question, then your reader, then your cards. You know what you will get before you draw.
- **Eight reader tones:** Gentle guide, Straight talker, Old-world mystic, Playful friend, Practical coach, Stoic philosopher, Folk storyteller and Fortune teller. Each choice shows a sample line in that voice.
- **Three spreads:** One card; Past · Present · Future; Situation · Challenge · Advice.
- **Two ways to draw:**
  - *Quick draw* deals the cards for you.
  - *Shuffle & pick* riffles the deck, spreads all 78 cards face down, and lets you choose each card.
- **The full Rider–Waite–Smith deck,** with upright and reversed meanings. Each card has a 1 in 4 chance of coming up reversed.
- **An AI reading that starts by itself** once the cards are turned over. It interprets each position, then sums up the spread:
  - OpenRouter is the main AI service.
  - Local Ollama is offered when it is running. Its readings stream in as they are written.
- **A record of every draw** under "How this reading was made".
- **Sharing:** a link that opens the same cards for someone else, with copy-link, X, Bluesky, Facebook, LinkedIn, Reddit, WhatsApp, email and the device's own share menu. The question and the AI reading are never put in the link.
- **Link previews and basic SEO:** favicon and home-screen icons, a 1200×630 preview image, Open Graph and Twitter/X tags, structured data, `robots.txt` and `sitemap.xml`.
- **Works on phones,** and respects the device's reduced-motion setting.

![Step 2 of the wizard: choosing the reader's tone and AI service](docs/screenshots/choose-reader.jpg)

![Shuffle & pick: one card placed, the rest of the deck spread face down](docs/screenshots/shuffle-and-pick.jpg)

## Run it

Needs Node.js 22 or newer.

```sh
cp .env.example .env   # then add your OPENROUTER_API_KEY
npm start              # http://localhost:8080
npm test               # unit tests, Node's built-in runner
```

### Readers

| Reader | How to turn it on |
| --- | --- |
| **OpenRouter** (main) | Set `OPENROUTER_API_KEY` in `.env`. Without a key it is listed as unavailable. |
| **Local Ollama** | Run Ollama on the same computer with at least one model pulled, e.g. `ollama pull gpt-oss:20b`. Nothing leaves your machine. |

### Settings

All settings are optional and can go in `.env`:

| Variable | Default | |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | – | Needed for OpenRouter |
| `OPENROUTER_MODEL` | `openrouter/free` | Any OpenRouter model id |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | |
| `OLLAMA_MODEL` | first installed model | Preferred model; others can be chosen on the page |
| `PORT` | `8080` | |
| `SITE_URL` | from the request | Public address, e.g. `https://tarot.example.com`. Set it in production so link previews, canonical links and the sitemap use the right address. On Vercel it defaults to the project's production domain. |

## How it is organised

```
server/
  index.js            HTTP server and routes
  config.js           settings from the environment
  http.js             JSON helpers and HttpError
  pages.js            serves pages/, filling in the site address
  static.js           serves public/, refuses paths outside it
  prompt.js           what the AI reader is told (rules + tone)
  readers/
    index.js          list of readers; how to add one
    openrouter.js
    ollama.js
pages/                files with a %SITE_URL% placeholder, served by the server
  index.html          the reading page
  faq.html            Technology FAQ
  robots.txt, sitemap.xml
public/               served as stored (a host may serve it from a CDN)
  js/                 ES modules, loaded straight by the browser
    main.js           wires the choices to the draw and reading
    wizard.js         Question → Reader → Cards steps and summary
    tones.js          reader tones (also read by the server)
    cards.js          deck data and spreads
    random.js         cryptographic shuffle
    table.js          slots and card flips
    picker.js         Shuffle & pick
    reader.js         AI service menu and streamed reading
    markdown.js       safe formatting of the model's text
    motion.js         cancellable timers, reduced motion
    share-link.js     cards packed into a share URL, and read back
    share-dialog.js   copy link, social sites, device share menu
  css/                plain CSS, one file per part of the page
    main.css          cascade-layer order and imports
  cards/              card images
  icons/              favicon PNGs and home-screen icons
  images/             link-preview image (1200×630)
  favicon.svg         the icon; the PNGs are rendered from it
  site.webmanifest
test/                 node --test
scripts/              review-rule checks; agent/ holds the AI agent team
docs/ROADMAP.md       what comes next
AGENTS.md             guide for AI coding agents working on this repo
REVIEW_RULES.md       what every change must meet, human or agent
```

### API

| Endpoint | |
| --- | --- |
| `GET /api/providers` | Readers the page can offer: `{ providers: [{ id, label, available, models, model }] }` |
| `POST /api/reading` | Body `{ spread, question, cards, tone, provider, model }`. `tone` is an id from `tones.js`; unknown ids get the default tone. Answers with the reading as plain text, streamed when the reader supports it. Errors come back as `{ error }` JSON with a 4xx or 5xx status. |

### Adding a reader

Create a module in `server/readers/` that exports `id`, `label`, `status()` and an async generator `read(messages, model)`, then add it to the list in [`server/readers/index.js`](server/readers/index.js). The page picks it up from `/api/providers`; no front-end change is needed.

### Adding a tone

Add an entry to `TONES` in [`public/js/tones.js`](public/js/tones.js) with an `id`, `name`, `blurb`, `sample` line and the `voice` instruction for the model. The page and the server both pick it up.

### Share links

`/?spread=1&cards=12,40r,3` opens a spread directly: `spread` is the position of the spread in `SPREADS`, and `cards` are positions in `DECK` in spread order, with `r` for reversed. Links that are malformed or don't match a spread are ignored and the wizard is shown.

### How changes are made

Most changes are planned, written and first reviewed by AI agents (`scripts/agent/`), run by GitHub Actions on models from Ollama Cloud (with an `OLLAMA_API_KEY` secret) or OpenRouter (with `OPENROUTER_API_KEY`):

1. An issue written from the "Agent task" template is the spec. Adding the `agent` label starts the **planner**, which posts a plan.
2. Adding `plan-approved` starts the **coder**, which works with a few sandboxed tools (list, read, search, edit files, run tests), then the automated checks and a **reviewer** on a different model. The coder gets up to two rounds; then a pull request opens, as a draft if it was not approved.
3. A person reviews and merges. If the agents get stuck, they comment and add `needs-human`.

[REVIEW_RULES.md](REVIEW_RULES.md) lists the rules every change must meet; the ones a machine can check are in `scripts/check-pr.js`. Agents may not change the checks, their own code, the shared prompt rules or the settings. Only the repository owner's labels start a run. [AGENTS.md](AGENTS.md) is the agents' guide to the code, and [docs/ROADMAP.md](docs/ROADMAP.md) lists what comes next.

To try the agents locally without posting anything, run them in a separate worktree. `AGENT_PROVIDER=ollama-local` uses your own Ollama (signed in to Ollama Cloud for the `:cloud` models); see `scripts/agent/providers.js`:

```sh
git worktree add ../tarot-trial origin/main && cd ../tarot-trial
AGENT_PROVIDER=ollama-local AGENT_BASE=main node ../tarot-reading/scripts/agent/index.js build 6 --local
```

## Deploying on Vercel

Import the repository in Vercel; no build settings are needed. `package.json` points Vercel to `server/index.js`, files in `public/` are served from Vercel's CDN, and the server handles the pages and the API.

Under **Settings → Environment Variables**, add `OPENROUTER_API_KEY`, and `SITE_URL` if you use your own domain. The Ollama reader is not offered there, since Ollama runs only on your own computer.

## Running it on a public server

The server is made for running on your own computer. Before putting it online:

- Set `SITE_URL` to the public address, so link previews and the sitemap point to it.
- Anyone who can reach the page can spend your OpenRouter credit. Use a key with a spending limit, and consider adding rate limiting or a login in front of it.
- The Ollama reader passes requests to the Ollama on the server's machine. Leave Ollama off there unless you mean to offer it.

## License

Code: [MIT](LICENSE). The card images are public domain (see Credits).

## Credits

Card artwork: Pamela Colman Smith, Rider–Waite–Smith Tarot (1909), public-domain scans via [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rider-Waite_tarot_deck).

For entertainment and personal reflection, not medical, legal or financial advice.

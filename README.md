# Tarot Reading

Draw a one- or three-card tarot spread, then ask an AI reader to interpret it.

## Run

```sh
cp .env.example .env   # then add your OPENROUTER_API_KEY
npm start              # http://localhost:8080
```

No dependencies; needs Node 22 or newer. `.env` is git-ignored.

The page has a [Technology FAQ](public/faq.html) explaining how it is built.

## Readers

The page offers whichever readers the server can reach:

| Reader | How to enable |
| --- | --- |
| **OpenRouter** (main) | Set `OPENROUTER_API_KEY` in `.env`. Without it, OpenRouter shows as unavailable. |
| **Local Ollama** | Run [Ollama](https://ollama.com) on the same computer with at least one model pulled. Nothing leaves your machine. |

Optional settings (also in `.env`):

| Variable | Default |
| --- | --- |
| `OLLAMA_URL` | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | first installed model (choose another on the page) |
| `OPENROUTER_MODEL` | `openrouter/free` |
| `PORT` | `8080` |

```sh
OLLAMA_MODEL=gpt-oss:20b npm start
```

## Credits

Card artwork: Pamela Colman Smith, Rider–Waite–Smith Tarot (1909), public-domain scans via Wikimedia Commons.

For entertainment and personal reflection, not medical, legal or financial advice.

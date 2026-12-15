// Settings read once from the environment (or from .env via `npm start`).
// Every value has a default, so the app runs with no configuration at all;
// only OpenRouter needs a key.

export const config = {
  port: Number(process.env.PORT) || 8080,

  // Public address of the site, e.g. https://tarot.example.com. Used in link
  // previews, canonical links and the sitemap. On Vercel it defaults to the
  // project's production domain; elsewhere, unset means "from the request".
  siteUrl: (
    process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")
  ).replace(/\/$/, ""),

  openrouter: {
    // Trimmed: a key pasted with a stray space or line break still works.
    apiKey: (process.env.OPENROUTER_API_KEY || "").trim(),
    model: process.env.OPENROUTER_MODEL || "openrouter/free",
    url: "https://openrouter.ai/api/v1/chat/completions",
  },

  ollama: {
    url: (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, ""),
    // Preferred model; falls back to the first installed one if it is missing.
    model: process.env.OLLAMA_MODEL || "",
  },

  // Largest request body /api/reading accepts, in characters.
  maxBodySize: 20_000,
};

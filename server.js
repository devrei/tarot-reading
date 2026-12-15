const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "public");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "openrouter/free";
const OLLAMA_URL = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "";

const SYSTEM_PROMPT =
  "You are a thoughtful tarot reader. Interpret the cards given, position by position, " +
  "then weave them into one short reflective summary (under 220 words). Be warm and concrete, " +
  "treat this as reflection and entertainment, never predict death, illness or finances as fact. " +
  "Use a short bold label for each position, then a paragraph for the summary.";

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
}

// Models installed in the local Ollama, or null when Ollama is not running.
async function ollamaModels() {
  try {
    const r = await fetch(OLLAMA_URL + "/api/tags", { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return null;
    const j = await r.json();
    return (j.models || []).map((m) => m.name);
  } catch {
    return null;
  }
}

async function providers(req, res) {
  const models = await ollamaModels();
  // OpenRouter is the main reader and always listed; Ollama only when it is running here.
  const list = [
    {
      id: "openrouter",
      label: "OpenRouter",
      available: Boolean(process.env.OPENROUTER_API_KEY),
      models: [OPENROUTER_MODEL],
      model: OPENROUTER_MODEL,
    },
  ];
  if (models && models.length) {
    const preferred = models.includes(OLLAMA_MODEL) ? OLLAMA_MODEL : models[0];
    list.push({ id: "ollama", label: "Local Ollama", available: true, models, model: preferred });
  }
  sendJson(res, 200, { providers: list });
}

function buildPrompt(q) {
  const cards = (Array.isArray(q.cards) ? q.cards : [])
    .slice(0, 10)
    .map(
      (c) =>
        `- ${String(c.position).slice(0, 40)}: ${String(c.name).slice(0, 40)}` +
        `${c.reversed ? " (reversed)" : ""} - ${String(c.meaning).slice(0, 200)}`
    )
    .join("\n");
  return (
    `Spread: ${String(q.spread).slice(0, 60)}\n` +
    `Question: ${String(q.question || "(none, general reading)").slice(0, 300)}\n` +
    `Cards:\n${cards}`
  );
}

const messages = (q) => [
  { role: "system", content: SYSTEM_PROMPT },
  { role: "user", content: buildPrompt(q) },
];

async function readOpenRouter(q, res) {
  if (!process.env.OPENROUTER_API_KEY) {
    return sendJson(res, 503, { error: "OpenRouter needs an API key: add OPENROUTER_API_KEY to .env and restart the server." });
  }
  let j;
  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.OPENROUTER_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: OPENROUTER_MODEL, messages: messages(q) }),
    });
    j = await r.json();
  } catch {
    return sendJson(res, 502, { error: "Could not reach OpenRouter." });
  }
  const text = j.choices && j.choices[0] && j.choices[0].message.content;
  if (!text) {
    return sendJson(res, 502, { error: (j.error && j.error.message) || "The model returned no text. Try again." });
  }
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end(text);
}

// Streams the answer to the page as plain text while Ollama writes it.
async function readOllama(q, res) {
  const models = await ollamaModels();
  if (!models) return sendJson(res, 503, { error: "Ollama is not running at " + OLLAMA_URL + "." });
  const model = String(q.model || "");
  if (!models.includes(model)) return sendJson(res, 400, { error: "That model is not installed in Ollama." });

  let r;
  try {
    r = await fetch(OLLAMA_URL + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: messages(q), stream: true }),
    });
  } catch {
    return sendJson(res, 502, { error: "Could not reach Ollama." });
  }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    return sendJson(res, 502, { error: j.error || "Ollama returned an error." });
  }

  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of r.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      const part = JSON.parse(line);
      if (part.message && part.message.content) res.write(part.message.content);
    }
  }
  res.end();
}

async function reading(req, res) {
  let body = "";
  for await (const c of req) {
    body += c;
    if (body.length > 20000) return res.writeHead(413).end();
  }
  let q;
  try {
    q = JSON.parse(body);
  } catch {
    return res.writeHead(400).end();
  }
  if (q.provider === "ollama") return readOllama(q, res);
  return readOpenRouter(q, res);
}

const PORT = Number(process.env.PORT) || 8080;

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/api/providers") return providers(req, res);
  if (req.method === "POST" && req.url === "/api/reading") return reading(req, res);
  let p = path.normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[\/\\])+/, "");
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(root, p);
  if (!f.startsWith(root)) return res.writeHead(403).end();
  fs.readFile(f, (e, d) => {
    if (e) return res.writeHead(404).end("Not found");
    const type = types[path.extname(f)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type + (type.startsWith("text") ? "; charset=utf-8" : "") }).end(d);
  });
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Stop the other server, or start with PORT=8081 npm start.`);
  } else {
    console.error(e.message);
  }
  process.exit(1);
});

// No host given: Node listens on both IPv4 and IPv6, so "localhost" works
// whether the browser resolves it to 127.0.0.1 or ::1.
server.listen(PORT, () => {
  console.log(`Tarot Reading is running at http://localhost:${PORT}`);
});

// Tarot Reading server: the pages (pages/), static files (public/) and two
// small JSON APIs.
//
//   GET  /api/providers  readers the page can offer (OpenRouter, local Ollama)
//   POST /api/reading    { spread, question, cards, tone, provider, model }
//                        → the reading as plain text, streamed when the reader
//                          supports it; errors come back as { error } JSON

import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { config } from "./config.js";
import { HttpError, readJson, sendJson } from "./http.js";
import { findPage, servePage } from "./pages.js";
import { buildMessages } from "./prompt.js";
import { findReader, listReaders } from "./readers/index.js";
import { serveStatic } from "./static.js";

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

async function handleProviders(req, res) {
  sendJson(res, 200, { providers: await listReaders() });
}

async function handleReading(req, res) {
  const request = await readJson(req, config.maxBodySize);
  const reader = findReader(request.provider) || findReader("openrouter");
  const chunks = reader.read(buildMessages(request), String(request.model || ""));

  // Wait for the first piece before answering, so setup errors (no key,
  // model missing, service down) still become a proper JSON error.
  const first = await chunks.next();
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  if (!first.done) res.write(first.value);
  for await (const text of chunks) res.write(text);
  res.end();
}

const ROUTES = {
  "GET /api/providers": handleProviders,
  "POST /api/reading": handleReading,
};

const server = http.createServer(async (req, res) => {
  const route = ROUTES[`${req.method} ${req.url}`];
  const page = !route && findPage(req.url);
  try {
    if (route) await route(req, res);
    else if (page) await servePage(page, req, res);
    else await serveStatic(PUBLIC_DIR, req, res);
  } catch (error) {
    if (res.headersSent) return res.end(); // failed mid-stream: keep what was sent
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 500) console.error(error);
    sendJson(res, status, { error: status === 500 ? "Something went wrong on the server." : error.message });
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${config.port} is already in use. Stop the other server, or start with PORT=8081 npm start.`);
  } else {
    console.error(error.message);
  }
  process.exit(1);
});

// No host given: Node listens on both IPv4 and IPv6, so "localhost" works
// whether the browser resolves it to 127.0.0.1 or ::1.
server.listen(config.port, () => {
  console.log(`Tarot Reading is running at http://localhost:${config.port}`);
});

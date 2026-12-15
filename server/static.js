// Serves the files in public/ (the page, styles, scripts and images).
//
// Link previews, canonical links and the sitemap need the site's full
// address, which a static file cannot know. Text files that contain the
// placeholder %SITE_URL% get it filled in as they are served (see siteUrl).

import { readFile } from "node:fs/promises";
import path from "node:path";

import { config } from "./config.js";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// File types that may contain %SITE_URL%.
const TEMPLATED = new Set([".html", ".xml", ".txt", ".webmanifest"]);
const PLACEHOLDER = /%SITE_URL%/g;

/**
 * Maps a request URL to a file inside `root`, or returns null when the path
 * would escape it (for example `/../server/config.js`).
 */
export function resolvePath(root, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url, "http://localhost").pathname);
  } catch {
    return null; // malformed percent-encoding
  }
  if (pathname.endsWith("/")) pathname += "index.html";
  const file = path.join(root, pathname);
  return file.startsWith(root + path.sep) ? file : null;
}

/**
 * The site's address without a trailing slash. SITE_URL wins when set (use
 * it in production); otherwise it is taken from the request's Host header,
 * which is right for local use. A Host that is not a plain host name falls
 * back to localhost, so odd headers cannot end up in the page.
 */
export function siteUrl(req) {
  if (config.siteUrl) return config.siteUrl;
  const host = req.headers.host || "";
  return /^[a-z0-9.-]+(:\d+)?$/i.test(host) || /^\[[0-9a-f:]+\](:\d+)?$/i.test(host)
    ? `http://${host}`
    : `http://localhost:${config.port}`;
}

export async function serveStatic(root, req, res) {
  const file = resolvePath(root, req.url);
  if (!file) return res.writeHead(403).end("Forbidden");
  let data;
  try {
    data = await readFile(file);
  } catch {
    return res.writeHead(404).end("Not found");
  }
  const ext = path.extname(file);
  if (TEMPLATED.has(ext)) data = data.toString("utf8").replace(PLACEHOLDER, siteUrl(req));
  res.writeHead(200, {
    "Content-Type": TYPES[ext] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(data);
}

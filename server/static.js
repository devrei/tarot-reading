// Serves the files in public/: styles, scripts, card images and icons.
// These are sent exactly as stored, so a host may also serve public/ from a
// CDN without the server (Vercel does). Pages that need filling in live in
// pages/ instead (see pages.js).

import { readFile } from "node:fs/promises";
import path from "node:path";

const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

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
  const file = path.join(root, pathname);
  return file.startsWith(root + path.sep) ? file : null;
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
  res.writeHead(200, {
    "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(data);
}

// Serves the files in public/ (the page, styles, scripts and card images).

import { readFile } from "node:fs/promises";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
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
  if (pathname.endsWith("/")) pathname += "index.html";
  const file = path.join(root, pathname);
  return file.startsWith(root + path.sep) ? file : null;
}

export async function serveStatic(root, req, res) {
  const file = resolvePath(root, req.url);
  if (!file) return res.writeHead(403).end("Forbidden");
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
  } catch {
    res.writeHead(404).end("Not found");
  }
}

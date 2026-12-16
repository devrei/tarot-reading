// Pages that need the site's full address: the two HTML pages, robots.txt
// and sitemap.xml. They live in pages/ rather than public/ because hosts
// like Vercel serve public/ straight from a CDN, which would leave the
// %SITE_URL% placeholder unfilled.
//
// Each file is named with a literal `new URL(…, import.meta.url)` so that
// bundlers which trace file use (Vercel's included) ship it with the server.

import { readFile } from "node:fs/promises";

import { config } from "./config.js";

const HTML = "text/html; charset=utf-8";

const PAGES = {
  "/": [new URL("../pages/index.html", import.meta.url), HTML],
  "/index.html": [new URL("../pages/index.html", import.meta.url), HTML],
  "/faq.html": [new URL("../pages/faq.html", import.meta.url), HTML],
  "/agents.html": [new URL("../pages/agents.html", import.meta.url), HTML],
  "/robots.txt": [new URL("../pages/robots.txt", import.meta.url), "text/plain; charset=utf-8"],
  "/sitemap.xml": [new URL("../pages/sitemap.xml", import.meta.url), "application/xml; charset=utf-8"],
};

/**
 * The site's address without a trailing slash, e.g. https://tarot.example.com.
 * Configured (SITE_URL, or the Vercel production domain) when available;
 * otherwise taken from the request. A Host that is not a plain host name
 * falls back to localhost, so odd headers cannot end up in the page.
 */
export function siteUrl(req) {
  if (config.siteUrl) return config.siteUrl;
  const host = req.headers.host || "";
  const plainHost = /^[a-z0-9.-]+(:\d+)?$/i.test(host) || /^\[[0-9a-f:]+\](:\d+)?$/i.test(host);
  if (!plainHost) return `http://localhost:${config.port}`;
  const https = req.headers["x-forwarded-proto"] === "https";
  return `${https ? "https" : "http"}://${host}`;
}

/** The page for a path (query string ignored), or undefined. */
export function findPage(url) {
  return PAGES[new URL(url, "http://localhost").pathname];
}

export async function servePage([file, type], req, res) {
  const text = (await readFile(file, "utf8")).replaceAll("%SITE_URL%", siteUrl(req));
  res.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
  res.end(text);
}

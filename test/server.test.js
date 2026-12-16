import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { buildMessages, describeSpread, SYSTEM_PROMPT } from "../server/prompt.js";
import { findPage, siteUrl } from "../server/pages.js";
import { resolvePath } from "../server/static.js";
import { DEFAULT_TONE, findTone } from "../public/js/tones.js";

const root = path.resolve("public");

test("static files resolve inside public/", () => {
  assert.equal(resolvePath(root, "/css/main.css?v=2"), path.join(root, "css/main.css"));
  assert.equal(resolvePath(root, "/cards/Cups%2001.jpg"), path.join(root, "cards/Cups 01.jpg"));
});

test("no request path reaches a file outside public/", () => {
  const attempts = ["/../server/config.js", "/%2e%2e/.env", "/..%2f.env", "/..%2f..%2fetc/passwd", "/cards/..%5c..%5c.env"];
  for (const url of attempts) {
    const file = resolvePath(root, url);
    // Either refused, or normalised to a path that stays inside public/.
    assert.ok(file === null || file.startsWith(root + path.sep), `${url} → ${file}`);
  }
  assert.equal(resolvePath(root, "/..%2f.env"), null);
  assert.equal(resolvePath(root, "/%E0%A4%A"), null); // malformed encoding
});

test("the prompt lists every card with its position", () => {
  const text = describeSpread({
    spread: "Past · Present · Future",
    question: "  What should I focus on?  ",
    cards: [
      { position: "Past", name: "The Star", reversed: false, meaning: "hope" },
      { position: "Present", name: "The Tower", reversed: true, meaning: "avoiding disaster" },
    ],
  });
  assert.equal(
    text,
    "Spread: Past · Present · Future\nQuestion: What should I focus on?\nCards:\n" +
      "- Past: The Star - hope\n- Present: The Tower (reversed) - avoiding disaster"
  );
});

test("the prompt handles a missing question and caps long input", () => {
  const text = describeSpread({
    spread: "One card",
    cards: Array.from({ length: 50 }, () => ({ position: "x", name: "y", meaning: "z".repeat(5000) })),
  });
  assert.ok(text.includes("Question: (none, general reading)"));
  assert.equal(text.split("\n").filter((l) => l.startsWith("- ")).length, 10);
  assert.ok(text.length < 3000);
});

test("messages start with the rules, then the chosen tone's voice", () => {
  const [system, user] = buildMessages({ spread: "One card", cards: [], tone: "direct" });
  assert.equal(system.role, "system");
  assert.ok(system.content.startsWith(SYSTEM_PROMPT));
  assert.ok(system.content.endsWith(`Voice: ${findTone("direct").voice}`));
  // A tone added later must reach the model too, not fall back to the default.
  assert.ok(buildMessages({ tone: "stoic" })[0].content.endsWith(`Voice: ${findTone("stoic").voice}`));
  assert.equal(user.role, "user");
});

test("an unknown or missing tone falls back to the default voice", () => {
  const voice = `Voice: ${findTone(DEFAULT_TONE).voice}`;
  assert.ok(buildMessages({ tone: "shouty" })[0].content.endsWith(voice));
  assert.ok(buildMessages({})[0].content.endsWith(voice));
});

test("pages are found by path, ignoring the query string", () => {
  assert.ok(findPage("/"));
  assert.equal(findPage("/?spread=1&cards=1,2,3"), findPage("/"));
  assert.ok(findPage("/faq.html") && findPage("/agents.html") && findPage("/robots.txt") && findPage("/sitemap.xml"));
  assert.equal(findPage("/css/main.css"), undefined);
});

test("the site address comes from a plain Host header, or falls back to localhost", () => {
  const req = (host, proto) => ({ headers: { host, "x-forwarded-proto": proto } });
  assert.equal(siteUrl(req("tarot.example.com")), "http://tarot.example.com");
  assert.equal(siteUrl(req("tarot.example.com", "https")), "https://tarot.example.com");
  assert.equal(siteUrl(req("localhost:8080")), "http://localhost:8080");
  assert.equal(siteUrl(req("[::1]:8080")), "http://[::1]:8080");
  assert.match(siteUrl(req('evil.com"><script>')), /^http:\/\/localhost:\d+$/);
  assert.match(siteUrl(req(undefined)), /^http:\/\/localhost:\d+$/);
});

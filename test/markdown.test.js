import assert from "node:assert/strict";
import { test } from "node:test";

import { renderMarkdown } from "../public/js/markdown.js";

test("formats bold labels and paragraphs", () => {
  assert.equal(
    renderMarkdown("**Past:**\nA quiet start.\n\nA summary."),
    "<p><strong>Past:</strong><br>A quiet start.</p><p>A summary.</p>"
  );
});

test("formats headings, lists, rules and italics", () => {
  assert.equal(renderMarkdown("## Present"), "<h3>Present</h3>");
  assert.equal(renderMarkdown("- one\n- two"), "<ul><li>one</li><li>two</li></ul>");
  assert.equal(renderMarkdown("---"), "<hr>");
  assert.equal(renderMarkdown("a *gentle* push"), "<p>a <em>gentle</em> push</p>");
});

test("never lets model text become HTML", () => {
  const html = renderMarkdown('<img src=x onerror="alert(1)"> **<script>alert(1)</script>**');
  assert.ok(!html.includes("<img"));
  assert.ok(!html.includes("<script"));
  assert.ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"));
});

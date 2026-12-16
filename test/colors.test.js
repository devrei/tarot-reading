import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// The printer's ink palette must stay readable. These are the WCAG 2.x contrast
// checks for every text colour on every background it is used on.
// https://www.w3.org/TR/WCAG21/#dfn-contrast-ratio

const css = readFileSync(new URL("../public/css/tokens.css", import.meta.url), "utf8");

const tokens = Object.fromEntries(
  [...css.matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()])
);

/** Parses #rgb, #rrggbb or #rrggbbaa into [r, g, b] in 0–255. */
function hexToRgb(hex) {
  const h = hex.replace(/^#/, "");
  const full = h.length === 3 || h.length === 4 ? [...h].map((c) => c + c).join("") : h;
  assert.match(full, /^[0-9a-f]{6}([0-9a-f]{2})?$/i, `${hex} is not a hex colour`);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

/** WCAG relative luminance: each sRGB channel linearised, then weighted. */
function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Contrast ratio of two colours, from 1:1 (identical) to 21:1 (black on white). */
function contrast(a, b) {
  const [l1, l2] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const ratio = (fg, bg) => contrast(tokens[fg], tokens[bg]);

test("text on the dark ink backgrounds meets WCAG AA (4.5:1)", () => {
  for (const bg of ["--bg", "--raised"]) {
    for (const fg of ["--ink", "--ink-soft", "--ink-faint", "--accent"]) {
      assert.ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg} is ${ratio(fg, bg).toFixed(2)}:1`);
    }
  }
});

test("text on the mustard button meets WCAG AA (4.5:1)", () => {
  assert.ok(ratio("--on-accent", "--accent") >= 4.5, `--on-accent on --accent is ${ratio("--on-accent", "--accent").toFixed(2)}:1`);
});

test("text on the paper panel meets WCAG AA (4.5:1)", () => {
  // --paper-2 is the darker end of the paper gradient, so it is the worst case.
  for (const fg of ["--paper-ink", "--paper-accent", "--paper-muted"]) {
    assert.ok(ratio(fg, "--paper-2") >= 4.5, `${fg} on --paper-2 is ${ratio(fg, "--paper-2").toFixed(2)}:1`);
  }
});

test("the contrast helpers agree with the WCAG reference values", () => {
  assert.equal(contrast("#000000", "#ffffff").toFixed(2), "21.00");
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
  assert.equal(contrast("#ffffff", "#ffffff").toFixed(2), "1.00");
});

// The old purple night sky and gold. None of them may come back in the styles or pages.
const OLD_COLOURS = ["#e8c879", "#f6dc97", "#b8924a", "#1a1033", "#1d1140", "#2a1f3d", "#4b2a7a", "#6b5a86", "#0d0820", "#050210", "#2a1430"];

function cssFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? cssFiles(path) : [path];
  });
}

test("no purple or gold from the old palette is left in public/css or pages", () => {
  const root = new URL("..", import.meta.url).pathname;
  const files = [...cssFiles(join(root, "public/css")), ...cssFiles(join(root, "pages"))];
  for (const file of files) {
    const text = readFileSync(file, "utf8").toLowerCase();
    for (const colour of OLD_COLOURS) {
      assert.ok(!text.includes(colour), `${file} still contains ${colour}`);
    }
  }
});

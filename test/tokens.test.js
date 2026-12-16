import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const dir = new URL("../public/css/", import.meta.url);
const files = readdirSync(dir).filter((name) => name.endsWith(".css"));
const css = Object.fromEntries(files.map((name) => [name, readFileSync(new URL(name, dir), "utf8")]));

// The names that were replaced by role names; a leftover would be a colour nobody defines.
const OLD_NAME = /--(night|plum|gold)/;

// Set from JavaScript (picker.js, table.js), so no CSS file defines them.
const JS_TOKENS = ["--cw", "--x", "--y", "--r", "--k", "--i"];

const defined = (name) => [...css[name].matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map((m) => m[1]);
const used = (name) => [...css[name].matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map((m) => m[1]);

test("no colour token is named after its colour", () => {
  for (const name of files) {
    assert.doesNotMatch(css[name], OLD_NAME, name);
  }
});

test("the colour tokens keep their values under their role names", () => {
  const tokens = Object.fromEntries(
    [...css["tokens.css"].matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()])
  );
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(tokens).filter(([name]) => !/^(--serif|--radius|--card-w|--ease-out)/.test(name))
    ),
    {
      "--bg": "#121a2b",
      "--surface": "#0d1422",
      "--raised": "#1c2740",
      "--raised-2": "#26345a",
      "--ink": "#efe9dc",
      "--ink-soft": "#c2c6cf",
      "--ink-faint": "#949cad",
      "--accent": "#e0b23a",
      "--accent-strong": "#f0c95a",
      "--accent-dim": "#e0b23a55",
      "--line": "#efe9dc22",
      "--red": "#c4452f",
      "--on-accent": "#121a2b",
      "--paper": "#f4eedf",
      "--paper-2": "#e9dfc6",
      "--paper-ink": "#1d2536",
      "--paper-accent": "#9e3524",
      "--paper-muted": "#5b6274"
    }
  );
});

test("every var() in public/css names a token that is defined", () => {
  const all = new Set(files.flatMap(defined));
  for (const name of files) {
    for (const token of used(name)) {
      assert.ok(all.has(token) || JS_TOKENS.includes(token), `${name} uses undefined ${token}`);
    }
  }
});

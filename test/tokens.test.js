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
      "--bg": "#0d0820",
      "--surface": "#170f33",
      "--raised": "#2a1a52",
      "--raised-2": "#3b2670",
      "--ink": "#ece4ff",
      "--ink-soft": "#b9acd9",
      "--ink-faint": "#8a7eaa",
      "--accent": "#e8c879",
      "--accent-strong": "#f6dc97",
      "--accent-dim": "#e8c87955",
      "--line": "#e8c87933",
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

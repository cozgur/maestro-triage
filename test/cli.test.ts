import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { run } from "../src/cli.ts";

// Runs from test/ (.ts) or dist/test/ (.js).
const ext = import.meta.url.endsWith(".ts") ? "ts" : "js";
const cliPath = fileURLToPath(new URL(`../src/cli.${ext}`, import.meta.url));
const ENV = { env: {}, home: "/nonexistent-home", isTTY: false };
const VERSION = "0.0.0";

test("--version prints the package version", () => {
  assert.deepEqual(run(["--version"], ENV), { code: 0, stdout: `${VERSION}\n`, stderr: "" });
});

test("bad usage exits with code 2", () => {
  assert.equal(run(["--nope"], ENV).code, 2);
  assert.equal(run(["--platform", "web"], ENV).code, 2);
});

test("no folder and no default output explains what to do", () => {
  const r = run([], ENV);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /No Maestro output at ~\/\.maestro\/tests/);
});

test("the CLI runs as a script", () => {
  const out = execFileSync(process.execPath, [cliPath, "--version"], { encoding: "utf8" });
  assert.equal(out, `${VERSION}\n`);
});

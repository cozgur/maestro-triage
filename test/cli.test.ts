import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { run } from "../src/cli.ts";

// Runs from test/ (.ts) or dist/test/ (.js).
const ext = import.meta.url.endsWith(".ts") ? "ts" : "js";
const cliPath = fileURLToPath(new URL(`../src/cli.${ext}`, import.meta.url));

test("--version prints the version", () => {
  assert.deepEqual(run(["--version"]), { code: 0, stdout: "0.0.0\n" });
});

test("unknown arguments exit with code 2", () => {
  assert.equal(run(["--nope"]).code, 2);
});

test("the CLI runs as a script", () => {
  const out = execFileSync(process.execPath, [cliPath, "--version"], { encoding: "utf8" });
  assert.equal(out, "0.0.0\n");
});

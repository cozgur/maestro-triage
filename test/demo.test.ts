// `maestro-triage demo`: the bundled demo corpus (built by npm run demo:build).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "../src/cli.ts";

const ENV = { env: {}, home: "/nonexistent-home", isTTY: false };

test("demo reports on the bundled corpus and shows the designed patterns", () => {
  const r = run(["demo", "--no-html"], ENV);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /16 sessions · 112 runs · android, ios/);
  assert.match(r.stdout, /2 flows failing since 2\.4\.0-431/);
  assert.match(r.stdout, /resurfaced/);
  // Eight unstable flows come first; the retry-only flows follow in --verbose.
  assert.match(run(["demo", "--no-html", "--verbose"], ENV).stdout, /passes with retries/);
  assert.ok(!/Seeded|always-fails/i.test(r.stdout), "no seeding in names");
});

test("demo writes maestro-triage-demo.html in the current folder", () => {
  const dir = mkdtempSync(join(tmpdir(), "maestro-triage-demo-"));
  const cwd = process.cwd();
  try {
    process.chdir(dir);
    const r = run(["demo"], ENV);
    assert.equal(r.code, 0);
    assert.match(r.stdout, /HTML report: .*maestro-triage-demo\.html/);
    assert.ok(existsSync(join(dir, "maestro-triage-demo.html")));
    assert.match(readFileSync(join(dir, "maestro-triage-demo.html"), "utf8"), /bundled demo corpus/);
    assert.equal(run(["demo", "extra"], ENV).code, 2);
  } finally {
    process.chdir(cwd);
    rmSync(dir, { recursive: true, force: true });
  }
});

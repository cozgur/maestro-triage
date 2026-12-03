// --format markdown: escaping and secrets, for $GITHUB_STEP_SUMMARY.
import { test } from "node:test";
import assert from "node:assert/strict";
import { md } from "../src/report/markdown.ts";
import { run } from "../src/cli.ts";
import { fixture } from "./helpers.ts";

const ENV = { env: {}, home: "/nonexistent-home", isTTY: false };

test("markdown escapes links, images, HTML and table pipes from artifact text", () => {
  const out = md("x](javascript:alert(1)) ![i](http://e/x.png) <img src=x> a|b `c`");
  assert.ok(!out.includes("](") && !out.includes("<img") && !/[^\\]\|/.test(out) && !/[^\\]`/.test(out), out);
});

test("--format markdown prints tables, no secret markers, and nothing else on stdout", () => {
  const r = run([fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir"), "--format", "markdown"], ENV);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /^### maestro-triage\n/);
  assert.match(r.stdout, /\| # \| Count \| Share \| Command and target \|/);
  for (const m of ["mt-secret-marker-7f3a9c", "mt-planted-token-41d2e8"]) assert.ok(!r.stdout.includes(m));
  assert.equal(run(["--format", "pdf"], ENV).code, 2);
});

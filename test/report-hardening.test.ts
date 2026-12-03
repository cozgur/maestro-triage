// CP3 pre-tag review findings: hostile text, crashes, wording edge cases,
// output safety and the changed-with-build rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyze, load } from "../src/index.ts";
import { run } from "../src/cli.ts";
import { fixture, remoteFixture } from "./helpers.ts";

const ENV = { env: {}, home: "/nonexistent-home", isTTY: false };
const BASE = () => fixture("synthetic", "size-mismatch", "2026-01-01_000000", "flow-a");

interface Step {
  command: Record<string, unknown>;
  metadata: { status: string; timestamp: number; error?: { message: string; debugMessage: string } };
}

/** One session with flow-a: passed or failed, with an optional run-meta.json. */
function session(root: string, n: number, opts: { fail?: boolean; meta?: Record<string, unknown>; mutate?: (steps: Step[]) => void } = {}): void {
  const id = `2026-01-${String(n).padStart(2, "0")}_000000`;
  const dir = join(root, id, "flow-a");
  mkdirSync(join(root, id), { recursive: true });
  cpSync(BASE(), dir, { recursive: true });
  const file = join(dir, "commands.json");
  const steps = JSON.parse(readFileSync(file, "utf8")) as Step[];
  for (const s of steps) s.metadata.timestamp += n * 86_400_000;
  if (opts.fail) {
    const last = steps[steps.length - 1]!;
    last.metadata.status = "FAILED";
    last.metadata.error = { message: 'Assertion is false: "Home" is visible', debugMessage: "" };
  }
  opts.mutate?.(steps);
  writeFileSync(file, JSON.stringify(steps));
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as { entries: { sizeBytes?: number }[] };
  for (const e of manifest.entries) delete e.sizeBytes;
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  if (opts.meta) writeFileSync(join(root, id, "run-meta.json"), JSON.stringify({ version: 1, ...opts.meta }));
}

function withTmp<T>(fn: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), "maestro-triage-hard-"));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("control and bidi characters from run-meta.json never reach terminal or HTML", () =>
  withTmp((dir) => {
    const evil = "\u001b]0;pwned\u001b\\B\u202eX";
    session(dir, 1, { meta: { buildId: "build-a", platform: "android" } });
    session(dir, 2, { fail: true, meta: { buildId: evil, platform: "android", suiteLabel: "s\u202euite" } });
    const r = run([dir, "--html", join(dir, "..", "x.html")], ENV);
    assert.ok(!/[\u001b\u202e]/.test(r.stdout), r.stdout);
    const html = readFileSync(join(dir, "..", "x.html"), "utf8");
    rmSync(join(dir, "..", "x.html"));
    assert.ok(!/[\u001b\u202e]/.test(html));
  }));

test("a failing script step whose target looks like a selector does not crash the report", () =>
  withTmp((dir) => {
    session(dir, 1, {
      fail: true,
      mutate: (steps) => {
        steps[3]!.command = { evalScriptCommand: { scriptString: '${output.ok = /text="\\d+"/.test(x)}' } };
        steps[3]!.metadata.error = { message: 'Element not found: text="\\d+"', debugMessage: "" };
      },
    });
    const r = run([dir, "--no-html"], ENV);
    assert.equal(r.code, 0, r.stderr);
  }));

test("when every signature is inactive the lead sentence does not say everything passed", () =>
  withTmp((dir) => {
    session(dir, 1, { fail: true });
    for (let n = 2; n <= 5; n++) session(dir, n);
    const r = run([dir, "--no-html"], ENV);
    assert.ok(!r.stdout.includes("All 5 runs passed"));
    assert.match(r.stdout, /No failure in the last 3 sessions; 1 earlier failure \(inactive signatures\)\./);
  }));

test("reports are never written into an input folder; write errors give exit 3 and keep the summary", () =>
  withTmp((dir) => {
    session(dir, 1);
    const inside = run([dir, "--html", join(dir, "2026-01-01_000000", "flow-a", "commands.json")], ENV);
    assert.equal(inside.code, 2);
    assert.match(inside.stderr, /inside an input folder/);
    assert.ok(readFileSync(join(dir, "2026-01-01_000000", "flow-a", "commands.json"), "utf8").startsWith("["));
    mkdirSync(join(dir, "..", "a-folder-hard"), { recursive: true });
    const isDir = run([dir, "--html", join(dir, "..", "a-folder-hard")], ENV);
    rmSync(join(dir, "..", "a-folder-hard"), { recursive: true, force: true });
    assert.equal(isDir.code, 3);
    assert.match(isDir.stdout, /HTML report not written: /);
    assert.match(isDir.stdout, /1 sessions · 1 runs|1 sessions? · 1 runs?/);
    assert.equal(run([dir, "--json", ""], ENV).code, 2);
  }));

test("JSON carries the analysed range and the reasons behind notes", () =>
  withTmp((dir) => {
    session(dir, 1);
    session(dir, 15);
    mkdirSync(join(dir, "2026-01-20_000000", "flow-b"), { recursive: true });
    writeFileSync(join(dir, "2026-01-20_000000", "flow-b", "commands.json"), "[]");
    const r = run([dir, "--no-html", "--json", "-"], ENV);
    const j = JSON.parse(r.stdout) as { range: { retentionWarning: string | null; sessions: number }; notices: string[] };
    assert.equal(j.range.sessions, 2);
    assert.match(j.range.retentionWarning ?? "", /older than 14 days/);
    assert.ok(j.notices.some((n) => /incomplete session 2026-01-20_000000 \(not counted\): .*no manifest\.json/.test(n)));
    const verbose = run([dir, "--no-html", "--verbose"], ENV);
    assert.match(verbose.stdout, /no manifest\.json \(the flow did not finish\)/);
  }));

test("changed with build needs separate builds in blocks; otherwise mixed outcomes", () => {
  const health = (specs: { build: string; fail: boolean; model?: string }[]) =>
    withTmp((dir) => {
      specs.forEach((s, i) => session(dir, i + 1, { fail: s.fail, meta: { buildId: s.build, deviceModel: s.model ?? "d1" } }));
      const f = analyze(load([dir])).flows[0]!;
      return [f.health, f.changedWithBuild];
    });
  assert.deepEqual(health([{ build: "a", fail: false }, { build: "a", fail: false }, { build: "b", fail: true }]), ["changed-with-build", { since: "b", outcome: "failed" }]);
  // Same build, two devices, both outcomes: not a build change.
  assert.equal(health([{ build: "a", fail: false, model: "d1" }, { build: "a", fail: true, model: "d2" }])[0], "mixed-outcomes");
  // A build that comes back after another: ambiguous.
  assert.equal(health([{ build: "x", fail: true }, { build: "y", fail: false }, { build: "x", fail: true }])[0], "mixed-outcomes");
});

test("history corpus view: attention order, tones and the failing-since line", () => {
  const out = run([remoteFixture("history", "with-meta", "test-output-dir"), "--no-html", "--json", "-"], ENV);
  assert.equal(out.code, 0);
  const term = run([remoteFixture("history", "with-meta", "test-output-dir"), "--no-html"], ENV).stdout;
  const flowsBlock = term.slice(term.indexOf("Flows ("));
  const order = ["build-break", "always-fails", "hotspot"].map((n) => flowsBlock.indexOf(` ${n} `));
  assert.ok(order.every((i) => i > 0) && order[0]! < order[1]! && order[1]! < order[2]!, flowsBlock);
  assert.match(term, /1 flow failing since build-b · 2 runs recovered on retry/);
  assert.match(term, /failing since build-b/);
  const verbose = run([remoteFixture("history", "with-meta", "test-output-dir"), "--no-html", "--verbose"], ENV).stdout;
  assert.match(verbose, /recovers-on-retry\s+passes with retries/);
  assert.ok(term.split("\n").length <= 36, `${term.split("\n").length} lines`);
});

// CP3 outputs: terminal, HTML, JSON. Secret markers, escaping, control
// characters, the zero-argument default path and the --no-* switches.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "../src/cli.ts";
import { maestroSlug } from "../src/parse/secrets.ts";
import { fixture } from "./helpers.ts";

const SYNTHETIC_MARKERS = [
  "synthetic-marker-9b1e",
  "synthetic-planted-55aa",
  "synthetic-typed-77c3",
  'synthetic"quo\\te-31f0',
  "synthetic typed phrase with many words 5c2d",
  "synthetic-runscript-a1b2",
];
const REAL_MARKERS = ["mt-secret-marker-7f3a9c", "mt-planted-token-41d2e8"];

function tmp(): { dir: string; done: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "maestro-triage-report-"));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

/** Runs the CLI on roots and returns terminal, HTML and JSON output. */
function outputs(roots: string[], extra: string[] = []): { terminal: string; html: string; json: string; code: number } {
  const t = tmp();
  try {
    const html = join(t.dir, "r.html");
    const json = join(t.dir, "r.json");
    const r = run([...roots, "--html", html, "--json", json, ...extra], { env: {}, home: "/nonexistent-home", isTTY: false });
    const read = (f: string): string => (existsSync(f) ? readFileSync(f, "utf8") : "");
    return { terminal: r.stdout, html: read(html), json: read(json), code: r.code };
  } finally {
    t.done();
  }
}

function forms(marker: string): string[] {
  const html = marker.replace(/[&<>"'`]/g, (ch) => `&#${ch.charCodeAt(0)};`);
  return [marker, JSON.stringify(marker).slice(1, -1), maestroSlug(marker), html];
}

/** Every embedded data: URI, decoded: markers must not hide in image bytes either. */
function embeddedBytes(html: string): string {
  return [...html.matchAll(/data:[a-z/]+;base64,([A-Za-z0-9+/=]+)/g)].map((m) => Buffer.from(m[1]!, "base64").toString("latin1")).join("\n");
}

test("secret markers appear in no output: terminal, HTML, JSON (synthetic)", () => {
  const o = outputs([fixture("synthetic", "secrets")]);
  assert.equal(o.code, 0);
  assert.ok(o.html.length > 0 && o.json.length > 0 && o.terminal.length > 0);
  const bytes = embeddedBytes(o.html);
  for (const m of SYNTHETIC_MARKERS) assert.ok(!bytes.includes(m), `${m} in embedded image bytes`);
  for (const m of SYNTHETIC_MARKERS) {
    for (const f of forms(m)) {
      for (const [name, text] of Object.entries({ terminal: o.terminal, html: o.html, json: o.json })) {
        assert.ok(!text.includes(f), `${m} leaked into ${name} as ${JSON.stringify(f)}`);
      }
    }
  }
});

test("secret markers appear in no output: terminal, HTML, JSON (real corpus)", () => {
  for (const c of ["android-api34-maestro-2.13.0", "android-api34-maestro-2.7.0"]) {
    const o = outputs([fixture("corpus", c, "test-output-dir")]);
    assert.equal(o.code, 0);
    assert.ok(o.html.length > 0 && o.json.length > 0);
    assert.ok(embeddedBytes(o.html).length > 0, "screenshots are embedded");
    for (const m of REAL_MARKERS) assert.ok(!embeddedBytes(o.html).includes(m), `${m} in embedded image bytes`);
    for (const m of REAL_MARKERS) {
      for (const f of forms(m)) {
        for (const [name, text] of Object.entries({ terminal: o.terminal, html: o.html, json: o.json })) {
          assert.ok(!text.includes(f), `${m} leaked into ${name} (${c}) as ${JSON.stringify(f)}`);
        }
      }
    }
  }
});

test("HTML escapes artifact text, has no script and a strict CSP; the terminal gets no control characters", () => {
  const t = tmp();
  try {
    cpSync(fixture("synthetic", "classes"), t.dir, { recursive: true });
    const cmdFile = join(t.dir, "2026-01-01_000000", "unknown", "commands.json");
    const cmds = JSON.parse(readFileSync(cmdFile, "utf8")) as { metadata: { error?: { message: string } } }[];
    cmds[3]!.metadata.error!.message = 'Boom <img src=x onerror=alert(1)></style><script>alert(2)</script> \u001b[31mred\u001b[0m';
    writeFileSync(cmdFile, JSON.stringify(cmds));
    const manifest = JSON.parse(readFileSync(join(t.dir, "2026-01-01_000000", "unknown", "manifest.json"), "utf8")) as { entries: { kind: string; sizeBytes?: number }[] };
    for (const e of manifest.entries) delete e.sizeBytes;
    writeFileSync(join(t.dir, "2026-01-01_000000", "unknown", "manifest.json"), JSON.stringify(manifest));
    const o = outputs([t.dir]);
    assert.ok(!o.html.includes("<img src=x"));
    assert.ok(!/<script/i.test(o.html));
    assert.ok(o.html.includes("&#60;img src=x onerror=alert(1)&#62;"));
    assert.match(o.html, /Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"/);
    assert.ok(!o.terminal.includes("\u001b"), "no escape character reaches the terminal");
  } finally {
    t.done();
  }
});

test("zero arguments read ~/.maestro/tests (or $XDG_STATE_HOME/maestro/tests) and write the default HTML report", () => {
  const t = tmp();
  const cwd = process.cwd();
  try {
    mkdirSync(join(t.dir, ".maestro"), { recursive: true });
    cpSync(fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir"), join(t.dir, ".maestro", "tests"), { recursive: true });
    const work = join(t.dir, "work");
    mkdirSync(work);
    process.chdir(work);
    const r = run([], { env: {}, home: t.dir, isTTY: false });
    assert.equal(r.code, 0);
    assert.match(r.stdout, /3 sessions · 30 runs/);
    assert.match(r.stdout, /Maestro deletes session folders older than 14 days/);
    assert.match(r.stdout, /HTML report: ~\/work\/maestro-triage-report\.html\n/);
    assert.ok(readFileSync(join(work, "maestro-triage-report.html"), "utf8").startsWith("<!DOCTYPE html>"));
    assert.ok(!r.stdout.includes(t.dir), "the home path is shown as ~");
    const again = run([], { env: {}, home: t.dir, isTTY: false });
    assert.match(again.stdout, /maestro-triage-report\.html \(replaced the existing file\)/);
    rmSync(join(work, "maestro-triage-report.html"));
    const none = run(["--no-html"], { env: {}, home: t.dir, isTTY: false });
    assert.ok(!none.stdout.includes("HTML report:"));
    assert.throws(() => readFileSync(join(work, "maestro-triage-report.html")));

    const xdg = join(t.dir, "state");
    mkdirSync(join(xdg, "maestro"), { recursive: true });
    cpSync(fixture("corpus", "android-api34-maestro-2.7.0", "test-output-dir"), join(xdg, "maestro", "tests"), { recursive: true });
    const x = run(["--no-html", "--verbose"], { env: { XDG_STATE_HOME: xdg }, home: t.dir, isTTY: false });
    assert.equal(x.code, 0);
    assert.match(x.stdout, /input: ~\/state\/maestro\/tests/);
  } finally {
    process.chdir(cwd);
    t.done();
  }
});

test("the default terminal output is short: no zero values, no evidence paths without --verbose", () => {
  const dir = fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir");
  const r = run([dir], { env: {}, home: "/nonexistent-home", isTTY: false });
  assert.ok(r.stdout.split("\n").length <= 32, `${r.stdout.split("\n").length} lines`);
  assert.ok(!/\b0 (flaky|failed|signatures|warned)/.test(r.stdout));
  assert.ok(!r.stdout.includes("evidence:"));
  assert.match(run([dir, "--verbose"], { env: {}, home: "/nonexistent-home", isTTY: false }).stdout, /evidence: /);
});

test("a default folder with only session logs points to --test-output-dir", () => {
  const r = run([fixture("corpus", "android-api34-maestro-2.13.0", "default-dir")], { env: {}, home: "/nonexistent-home", isTTY: false });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /hold only maestro\.log: the flows were written to --test-output-dir; pass that folder/);
});

test("--no-screenshots and --no-logs leave screenshots and log paths out of the HTML", () => {
  const dir = fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir");
  const full = outputs([dir]);
  assert.match(full.html, /src="data:image\/png;base64,/);
  assert.match(full.html, /logs\/device-logcat\.txt/);
  const bare = outputs([dir], ["--no-screenshots", "--no-logs"]);
  assert.ok(!bare.html.includes("data:image"));
  assert.ok(!bare.html.includes("logs/"));
});

test("--platform filters every view", () => {
  const dir = fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir");
  const ios = outputs([dir], ["--platform", "ios"]);
  assert.match(ios.terminal, /No Maestro sessions with per-flow output/);
  assert.equal(ios.html, "", "no HTML without sessions");
  const android = JSON.parse(outputs([dir], ["--platform", "android"]).json) as { analysis: { totals: { executions: number } } };
  assert.equal(android.analysis.totals.executions, 30);
});

test("the report wording follows the brief", () => {
  const o = outputs([fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir")]);
  assert.match(o.html, /3 failures share this signature/);
  for (const text of [o.terminal, o.html]) {
    // Four signatures tie at 3 failures each, so all four are named (no arbitrary cut).
    assert.match(text, /These 4 signatures account for 100% of failures/);
    assert.match(text, /matched (across sessions )?by name and file name/);
    assert.match(text, /Failure signatures/);
    assert.ok(!text.includes("Recurring failure signatures"));
  }
  for (const text of [o.terminal, o.html]) {
    assert.ok(!/regression|resolves|root cause of/i.test(text.replace(/not a shared root cause/g, "")));
  }
});

// Hand-built synthetic inputs (fixtures/synthetic, see its README).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "../src/index.ts";
import { fixture } from "./helpers.ts";

const S = "2026-01-01_000000";

function treeHash(dir: string): string {
  const h = createHash("sha256");
  for (const d of readdirSync(dir, { recursive: true, withFileTypes: true }).sort((a, b) =>
    join(a.parentPath, a.name) < join(b.parentPath, b.name) ? -1 : 1,
  )) {
    const p = join(d.parentPath, d.name);
    h.update(p);
    if (d.isFile()) h.update(readFileSync(p));
  }
  return h.digest("hex");
}

function tmpCopy(name: string): { dir: string; done: () => void } {
  const base = mkdtempSync(join(tmpdir(), "maestro-triage-"));
  const dir = join(base, name);
  cpSync(fixture("synthetic", name), dir, { recursive: true });
  return { dir, done: () => rmSync(base, { recursive: true, force: true }) };
}

test("an unknown manifest schema version is a clear error and the session is not counted", () => {
  const r = load([fixture("synthetic", "unknown-schema")]);
  assert.equal(r.sessions.length, 0);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0]!, /unsupported \$schema ".*artifact-manifest\/v2\.schema\.json"/);
  assert.match(r.errors[0]!, /reads Maestro artifact-manifest v1/);
  assert.equal(r.incomplete.length, 1);
});

test("paths that leave the flow folder are rejected", () => {
  const flow = load([fixture("synthetic", "path-escape")]).sessions[0]!.flows[0]!;
  assert.ok(flow.notes.some((n) => /rejected CRASH_REPORT entry: path ".*etc\/passwd" leaves the flow folder/.test(n)));
  assert.ok(flow.notes.some((n) => /rejected ANR_REPORT entry: absolute path/.test(n)));
  const failed = flow.steps.find((s) => s.status === "FAILED")!;
  assert.deepEqual(failed.artifacts, [
    { kind: "SCREENSHOT", path: null, dropped: "unsafe-path" },
    { kind: "SCREEN_HIERARCHY", path: null, dropped: "unsafe-path" },
  ]);
  assert.ok(!JSON.stringify(flow).includes("etc/passwd\"}"), "no rejected path is exposed as a usable path");
});

test("symlinks that resolve outside the flow folder are rejected", () => {
  const { dir, done } = tmpCopy("size-mismatch");
  try {
    const flowDir = join(dir, S, "flow-a");
    const outside = join(dir, "secret.txt");
    writeFileSync(outside, "outside the flow folder\n");
    rmSync(join(flowDir, "logs", "device-logcat.txt"));
    symlinkSync(outside, join(flowDir, "logs", "device-logcat.txt"));
    symlinkSync(join(dir), join(flowDir, "screenshots"));
    const commands = JSON.parse(readFileSync(join(flowDir, "commands.json"), "utf8")) as { metadata: { artifacts?: unknown[] } }[];
    commands[3]!.metadata.artifacts = [{ type: "SCREENSHOT", path: "screenshots/secret.txt" }];
    writeFileSync(join(flowDir, "commands.json"), JSON.stringify(commands));
    const manifest = JSON.parse(readFileSync(join(flowDir, "manifest.json"), "utf8")) as { entries: { kind: string; sizeBytes?: number }[] };
    for (const e of manifest.entries) if (e.kind === "COMMAND_METADATA") delete e.sizeBytes;
    writeFileSync(join(flowDir, "manifest.json"), JSON.stringify(manifest));

    const flow = load([dir]).sessions[0]!.flows[0]!;
    assert.ok(flow.notes.some((n) => /rejected DEVICE_LOG entry: .*resolves outside the flow folder \(symlink\)/.test(n)));
    assert.deepEqual(flow.steps[3]!.artifacts, [{ kind: "SCREENSHOT", path: null, dropped: "unsafe-path" }]);
    // Without a device log, the platform is not guessed.
    assert.equal(flow.platform, "unknown");
  } finally {
    done();
  }
});

test("a size mismatch is tolerated and noted; unknown kinds are skipped", () => {
  const r = load([fixture("synthetic", "size-mismatch")]);
  assert.equal(r.sessions.length, 1);
  const flow = r.sessions[0]!.flows[0]!;
  assert.equal(flow.outcome, "passed");
  assert.ok(flow.notes.some((n) => /size mismatch for logs\/maestro\.log: manifest 999999 bytes/.test(n)));
  assert.ok(flow.notes.includes("unknown manifest kind FUTURE_KIND skipped"));
});

test("incomplete and malformed sessions are listed separately, never counted", () => {
  const r = load([fixture("synthetic", "incomplete"), fixture("synthetic", "malformed")]);
  assert.equal(r.sessions.length, 0);
  assert.deepEqual(
    r.incomplete.map((i) => [i.root, i.id, i.reasons.length]),
    [
      [0, S, 1],
      [1, S, 1],
    ],
  );
  assert.match(r.incomplete[0]!.reasons[0]!, /flow-b: no manifest\.json/);
  assert.match(r.incomplete[1]!.reasons[0]!, /commands\.json not valid JSON/);
});

test("the same session given twice is analysed once", () => {
  const { dir, done } = tmpCopy("size-mismatch");
  try {
    const r = load([fixture("synthetic", "size-mismatch"), dir]);
    assert.equal(r.sessions.length, 1);
    assert.deepEqual(r.duplicates, [{ root: 1, id: S, folder: S, duplicateOf: `0:${S}` }]);
  } finally {
    done();
  }
});

test("identity: name + MAESTRO_FILENAME + platform; ambiguous only when both match", () => {
  const flows = load([fixture("synthetic", "identity")]).sessions[0]!.flows;
  const by = Object.fromEntries(flows.map((f) => [f.folder.split("/").pop()!, f]));
  assert.equal(by["login"]!.identity.ambiguous, true);
  assert.equal(by["login-2"]!.identity.ambiguous, true);
  assert.equal(by["login-2"]!.flowName, "login");
  assert.equal(by["checkout"]!.identity.ambiguous, false);
  assert.equal(by["checkout-2"]!.flowName, "checkout");
  assert.equal(by["checkout-2"]!.nameSource, "folder-suffix-removed");
  assert.notEqual(by["checkout"]!.identity.key, by["checkout-2"]!.identity.key);
  assert.equal(by["report-2"]!.flowName, "report-2");
  assert.equal(by["report-2"]!.nameSource, "folder");
  for (const f of flows) assert.equal(f.identity.matchedBy, "name+file");
});

test("platform falls back to run-meta.json when there is no device log", () => {
  const s = load([fixture("synthetic", "run-meta")]).sessions[0]!;
  assert.deepEqual(s.runMeta, {
    commit: "0123abc",
    branch: "main",
    buildId: "42",
    suiteLabel: "synthetic-suite",
    platform: "ios",
    deviceModel: "iPhone 15",
    osVersion: "17.2",
  });
  assert.equal(s.flows[0]!.platform, "ios");
  assert.equal(s.flows[0]!.platformSource, "run-meta");
  assert.match(s.flows[0]!.identity.key, /synthetic-suite/);
});

test("input folders are never modified", () => {
  const before = treeHash(fixture("synthetic"));
  for (const name of readdirSync(fixture("synthetic")).filter((n) => !n.endsWith(".md"))) load([fixture("synthetic", name)]);
  assert.equal(treeHash(fixture("synthetic")), before);
});

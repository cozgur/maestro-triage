// The history corpus (8 real sessions, results chosen by design) against
// ground-truth.json, plus direct tests of each term, each signature status,
// the changed-flow case and the build-aware flaky rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, load, signatureStatus, STATUS_WINDOW_SESSIONS } from "../src/index.ts";
import type { Analysis } from "../src/index.ts";
import { compare, type GroundTruth } from "./groundTruth.ts";
import { matchSnapshot, remoteFixture, repoRoot } from "./helpers.ts";

const variants = readdirSync(remoteFixture("history"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const GROUND_TRUTH = join(repoRoot, "ci", "flows", "history", "ground-truth.json");

function run(variant: string): { gt: GroundTruth; analysis: Analysis; loaded: ReturnType<typeof load> } {
  const dir = remoteFixture("history", variant);
  const gt = JSON.parse(readFileSync(GROUND_TRUTH, "utf8")) as GroundTruth;
  const loaded = load([join(dir, "test-output-dir")]);
  return { gt, loaded, analysis: analyze(loaded, { statusWindowSessions: gt.statusWindowSessions }) };
}

test("both history variants exist", () => {
  assert.deepEqual(variants, ["no-meta", "with-meta"]);
});

for (const variant of variants) {
  test(`${variant}: every ground-truth check matches`, () => {
    const { gt, analysis, loaded } = run(variant);
    assert.deepEqual(loaded.errors, []);
    assert.deepEqual(loaded.incomplete, []);
    const mismatches = compare(gt, variant, analysis, loaded).filter((c) => !c.ok);
    assert.deepEqual(mismatches, []);
  });

  test(`${variant}: analysis snapshot`, () => {
    matchSnapshot(`history-${variant}`, run(variant).analysis);
  });
}

const flow = (a: Analysis, name: string) => a.flows.find((f) => f.identity.flowName === name)!;
const sig = (a: Analysis, name: string, target: string) =>
  a.signatures.find((s) => s.target.includes(target) && s.flows.some((id) => a.flows.find((f) => f.id === id)?.identity.flowName === name))!;

test("flaky flow: both outcomes on the same build, with the build named as evidence", () => {
  const a = run("with-meta").analysis;
  const f = flow(a, "intermittent");
  assert.equal(f.health, "flaky");
  assert.match(f.healthEvidence, /^both outcomes on build build-a \(android, sdk_gphone64_x86_64, OS 14\): failed in session 2, passed in sessions 1, 3, 4$/);
});

test("changed with build: one outcome per build, a different one after the change; named by the build", () => {
  const f = flow(run("with-meta").analysis, "build-break");
  assert.equal(f.health, "changed-with-build");
  assert.deepEqual(f.changedWithBuild, { since: "build-b", outcome: "failed" });
  assert.equal(f.healthEvidence, "failing since build build-b: build-a passed 4/4, build-b failed 4/4");
});

test("mixed outcomes: the same pattern without run-meta.json is never called flaky", () => {
  const a = run("no-meta").analysis;
  for (const name of ["intermittent", "resurfacing", "hotspot"]) {
    assert.equal(flow(a, name).health, "mixed-outcomes");
    assert.match(flow(a, name).healthEvidence, /have no build id/);
  }
  assert.ok(a.flows.every((f) => f.health !== "flaky"));
});

test("recovered on retry is per execution and does not make a flow flaky", () => {
  for (const variant of variants) {
    const f = flow(run(variant).analysis, "recovers-on-retry");
    assert.equal(f.health, "passing");
    assert.deepEqual(f.executions.filter((e) => e.recoveredOnRetry).map((e) => e.session), [3, 6]);
  }
});

test("signature status on the corpus: new, recurring, resurfaced and inactive (W = 3)", () => {
  const a = run("no-meta").analysis;
  const r = sig(a, "resurfacing", "Seeded resurfacing element");
  assert.deepEqual([r.status, r.sessions, r.absentBeforeLatest, r.absentSinceLatest], ["resurfaced", [1, 2, 8], 5, 0]);
  const n = sig(a, "new-failure", "Seeded new failure");
  assert.deepEqual([n.status, n.sessions], ["new", [8]]);
  const c = sig(a, "always-fails", "Seeded always missing");
  assert.deepEqual([c.status, c.count, c.shareOfFailures > 0], ["recurring", 8, true]);
  const i = sig(a, "hotspot", "Seeded hotspot A");
  assert.deepEqual([i.status, i.sessions, i.absentSinceLatest], ["inactive", [2, 4], 4]);
  assert.equal(sig(a, "hotspot", "Seeded hotspot B").status, "new");
  assert.equal(sig(a, "intermittent", "Seeded intermittent").status, "recurring");
});

test("signature status rule, each case and the order of checks (W = 3)", () => {
  const ran = [1, 2, 3, 4, 5, 6, 7, 8];
  const st = (seen: number[], ranIn = ran) => signatureStatus(seen, ranIn, STATUS_WINDOW_SESSIONS).status;
  assert.equal(STATUS_WINDOW_SESSIONS, 3);
  assert.equal(st([8]), "new");
  assert.equal(st([6]), "new"); // first seen within the last 3
  assert.equal(st([5]), "inactive"); // last seen more than 3 sessions ago
  assert.equal(st([6, 7]), "new"); // new wins over recurring while first seen is in the window
  assert.equal(st([5, 6]), "recurring");
  assert.equal(st([1, 2, 6]), "resurfaced"); // gap 3, 4, 5 = 3 >= W
  assert.equal(st([1, 3, 6]), "recurring"); // gap 4, 5 = 2 < W
  assert.equal(st([1, 2]), "inactive"); // inactive wins over everything
  // Only sessions in which the flow ran count: a flow that ran in 1, 2, 9, 10, 11
  assert.equal(st([1], [1, 2, 9, 10, 11]), "inactive");
  assert.equal(st([2], [1, 2, 9, 10]), "new");
});

test("since first run: a flow with W sessions or fewer, failing since its first", () => {
  const st = (seen: number[], ranIn: number[]) => signatureStatus(seen, ranIn, STATUS_WINDOW_SESSIONS).status;
  assert.equal(st([1, 2, 3], [1, 2, 3]), "since-first-run");
  assert.equal(st([1], [1, 2]), "since-first-run");
  assert.equal(st([2, 3], [1, 2, 3]), "new"); // the flow ran once without it
  assert.equal(st([1, 2, 3, 4], [1, 2, 3, 4]), "recurring"); // enough history
});

test("changed flow definition: reported at session 5, hotspot counts only executions that reached the new step", () => {
  const f = flow(run("no-meta").analysis, "grows-a-step");
  assert.equal(f.definitionChanges.length, 1);
  assert.equal(f.definitionChanges[0]!.session, 5);
  assert.equal(f.definitionChanges[0]!.previousSession, 4);
  assert.equal(f.definitionChanges[0]!.added.length, 1);
  assert.deepEqual(f.definitionChanges[0]!.removed, []);
  const h = f.hotspots.find((x) => x.step === f.definitionChanges[0]!.added[0])!;
  assert.deepEqual([h.reached, h.failed, h.rate], [4, 1, 0.25]);
});

test("hotspot rate is among executions that reached the step, each counted once", () => {
  const f = flow(run("with-meta").analysis, "hotspot");
  const failing = f.hotspots.filter((h) => h.failed > 0).map((h) => [h.reached, h.failed]);
  assert.deepEqual(failing, [
    [8, 2],
    [6, 1],
  ]);
});

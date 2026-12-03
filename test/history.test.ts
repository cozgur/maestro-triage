// The history corpus (8 real sessions, results chosen by design) against
// ground-truth.json, plus direct tests of each term, each signature status,
// the changed-flow case and the build-aware flaky rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, load } from "../src/index.ts";
import type { Analysis } from "../src/index.ts";
import { compare, type GroundTruth } from "./groundTruth.ts";
import { fixture, matchSnapshot } from "./helpers.ts";

const variants = readdirSync(fixture("history")).sort();

function run(variant: string): { gt: GroundTruth; analysis: Analysis; loaded: ReturnType<typeof load> } {
  const dir = fixture("history", variant);
  const gt = JSON.parse(readFileSync(join(dir, "ground-truth.json"), "utf8")) as GroundTruth;
  const loaded = load([join(dir, "test-output-dir")]);
  return { gt, loaded, analysis: analyze(loaded, { resurfaceAfterAbsentSessions: gt.resurfaceAfterAbsentSessions }) };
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

const flow = (a: Analysis, name: string) => a.flows.find((f) => f.flowName === name)!;
const sig = (a: Analysis, name: string, target: string) =>
  a.signatures.find((s) => s.target.includes(target) && s.flows.some((k) => JSON.parse(k)[2] === name))!;

test("flaky flow: both outcomes on the same build, with the build named as evidence", () => {
  const a = run("with-meta").analysis;
  const f = flow(a, "intermittent");
  assert.equal(f.health, "flaky");
  assert.match(f.healthEvidence, /^both outcomes on build build-a \(android, sdk_gphone64_x86_64, OS 14\): failed in sessions 2, passed in 1, 3, 4$/);
});

test("mixed outcomes: the outcome follows the build, so not flaky", () => {
  const f = flow(run("with-meta").analysis, "build-break");
  assert.equal(f.health, "mixed-outcomes");
  assert.match(f.healthEvidence, /each build had a single outcome/);
});

test("mixed outcomes: the same pattern without run-meta.json is never called flaky", () => {
  const a = run("no-meta").analysis;
  for (const name of ["intermittent", "resurfacing", "hotspot"]) {
    assert.equal(flow(a, name).health, "mixed-outcomes");
    assert.match(flow(a, name).healthEvidence, /without build info/);
  }
  assert.ok(a.flows.every((f) => f.health !== "flaky"));
});

test("recovered on retry is per execution and does not make a flow flaky", () => {
  for (const variant of variants) {
    const f = flow(run(variant).analysis, "recovers-on-retry");
    assert.equal(f.health, "consistent");
    assert.deepEqual(f.executions.filter((e) => e.recoveredOnRetry).map((e) => e.session), [3, 6]);
  }
});

test("signature status: new, recurring and resurfaced", () => {
  const a = run("no-meta").analysis;
  const r = sig(a, "resurfacing", "Seeded resurfacing element");
  assert.deepEqual([r.status, r.sessions, r.absentBeforeLatest], ["resurfaced", [1, 2, 8], 5]);
  const n = sig(a, "new-failure", "Seeded new failure");
  assert.deepEqual([n.status, n.sessions], ["new", [8]]);
  const c = sig(a, "always-fails", "Seeded always missing");
  assert.deepEqual([c.status, c.count, c.shareOfFailures > 0], ["recurring", 8, true]);
  // With a smaller threshold the 1-session gap of "intermittent" (5 → 7) counts as resurfaced.
  const strict = analyze(load([fixture("history", "no-meta", "test-output-dir")]), { resurfaceAfterAbsentSessions: 1 });
  assert.equal(sig(strict, "intermittent", "Seeded intermittent").status, "resurfaced");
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

test("hotspot rate is among executions that reached the step", () => {
  const f = flow(run("with-meta").analysis, "hotspot");
  const failing = f.hotspots.filter((h) => h.failed > 0).map((h) => [h.reached, h.failed]);
  assert.deepEqual(failing, [
    [8, 2],
    [6, 1],
  ]);
});

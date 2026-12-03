// Real iOS output (fixtures-ios-r1: Maestro 2.13.0, iOS 18.5 simulator).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, load } from "../src/index.ts";
import { run } from "../src/cli.ts";
import { fixture, matchSnapshot, remoteFixture, repoRoot } from "./helpers.ts";

const dir = () => remoteFixture("ios", "test-output-dir");

test("the iOS corpus parses: platform from the simulator/xctest device logs, expected outcomes", () => {
  const r = load([dir()]);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.incomplete, []);
  assert.deepEqual(r.skipped, []);
  assert.equal(r.sessions.length, 3);
  const expected = (JSON.parse(readFileSync(join(repoRoot, "ci", "flows", "ios", "expected.json"), "utf8")) as { outcomes: Record<string, string> }).outcomes;
  for (const s of r.sessions) {
    assert.equal(s.runMeta?.platform, "ios");
    assert.deepEqual(s.flows.map((f) => f.fileName).sort(), Object.keys(expected).sort());
    for (const f of s.flows) {
      assert.equal(f.platform, "ios");
      assert.equal(f.platformSource, "device-log");
      const got = f.outcome === "passed" && f.recoveredOnRetry ? "passedOnRetry" : f.outcome;
      assert.equal(got, expected[f.fileName!], f.folder);
      // Both iOS device logs are listed and path-checked.
      assert.deepEqual(
        f.artifacts.filter((a) => a.kind === "DEVICE_LOG").map((a) => a.path!.split("/").pop()),
        ["device-simulator.log", "device-xctest.log"],
      );
    }
  }
  matchSnapshot("corpus-ios-sim-ios18.5-maestro-2.13.0", r);
});

test("Android and iOS together: platform is part of identity, and --platform filters", () => {
  const android = fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir");
  const a = analyze(load([dir(), android]));
  const wrongSelector = a.flows.filter((f) => f.identity.fileName === "wrong-selector");
  assert.deepEqual(wrongSelector.map((f) => f.identity.platform).sort(), ["android", "ios"]);
  const env = { env: {}, home: "/nonexistent-home", isTTY: false };
  const ios = run([dir(), android, "--platform", "ios", "--json", "-"], env);
  const parsed = JSON.parse(ios.stdout) as { analysis: { totals: { executions: number }; flows: { identity: { platform: string } }[] } };
  assert.equal(parsed.analysis.totals.executions, 12);
  assert.ok(parsed.analysis.flows.every((f) => f.identity.platform === "ios"));
});

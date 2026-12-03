// Retry inference: recovered-on-retry is claimed only for identifiable retry
// blocks; repeat loops are never retries.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { load } from "../src/index.ts";
import type { FlowExecution } from "../src/index.ts";
import { fixture } from "./helpers.ts";

function flowsByFile(corpus: string, fileName: string): FlowExecution[] {
  const result = load([join(fixture("corpus", corpus), "test-output-dir")]);
  return result.sessions.flatMap((s) => s.flows.filter((f) => f.fileName === fileName));
}

for (const corpus of readdirSync(fixture("corpus")).sort()) {
  test(`${corpus}: passes-on-retry recovers on the second attempt`, () => {
    const flows = flowsByFile(corpus, "passes-on-retry");
    assert.equal(flows.length, 3);
    for (const f of flows) {
      assert.equal(f.outcome, "passed");
      assert.equal(f.recoveredOnRetry, true);
      assert.equal(f.retries.length, 1);
      const r = f.retries[0]!;
      assert.equal(r.identifiable, true);
      assert.equal(r.recovered, true);
      assert.deepEqual(r.attempts.map((a) => a.failed), [true, false]);
    }
  });

  test(`${corpus}: a repeat loop is not a retry`, () => {
    const repeat = flowsByFile(corpus, "repeat-loop");
    assert.equal(repeat.length, 3);
    for (const f of repeat) {
      assert.equal(f.retries.length, 0);
      assert.equal(f.recoveredOnRetry, false);
      assert.ok(f.steps.some((s) => s.commandType === "repeat"));
    }
  });

  test(`${corpus}: exhausted retries are not a recovery`, () => {
    const exhausted = flowsByFile(corpus, "retry-exhausted");
    assert.equal(exhausted.length, 3);
    for (const f of exhausted) {
      assert.equal(f.outcome, "failed");
      assert.equal(f.recoveredOnRetry, false);
      assert.ok(f.retries.every((r) => !r.recovered));
    }
  });
}

function retryCase(name: string): FlowExecution {
  const flows = load([fixture("synthetic", "retry-cases")]).sessions[0]!.flows;
  return flows.find((f) => f.fileName === name)!;
}

test("a restart without a failed step is not identifiable", () => {
  const r = retryCase("restart-without-failure").retries[0]!;
  assert.equal(r.identifiable, false);
  assert.equal(r.recovered, false);
  assert.match(r.reason!, /do not follow the declared list/);
});

test("a last attempt that does not replay the declared list is not a recovery", () => {
  const f = retryCase("partial");
  assert.equal(f.retries[0]!.identifiable, false);
  assert.equal(f.recoveredOnRetry, false);
  assert.match(f.retries[0]!.reason!, /did not replay the whole declared list/);
});

test("a declared list that starts with the same command twice still splits into attempts", () => {
  const f = retryCase("dup-first");
  assert.equal(f.retries[0]!.identifiable, true);
  assert.deepEqual(f.retries[0]!.attempts.map((a) => [a.firstSeq, a.lastSeq, a.failed]), [
    [4, 6, true],
    [7, 9, false],
  ]);
  assert.equal(f.recoveredOnRetry, true);
});

test("nested retries: an inner recovery does not fail the outer attempt", () => {
  const f = retryCase("nested");
  const [outer, innerExhausted, innerRecovered] = f.retries;
  assert.deepEqual(outer!.attempts.map((a) => a.failed), [true, false]);
  assert.equal(outer!.recovered, true);
  assert.equal(innerExhausted!.recovered, false);
  assert.equal(innerExhausted!.attempts.length, 2);
  assert.equal(innerRecovered!.recovered, true);
  for (const r of f.retries) assert.equal(r.inferred, true);
});

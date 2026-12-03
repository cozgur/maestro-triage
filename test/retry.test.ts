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

  const repeat = flowsByFile(corpus, "repeat-loop");
  test(`${corpus}: a repeat loop is not a retry`, { skip: repeat.length === 0 && "no repeat-loop flow" }, () => {
    for (const f of repeat) {
      assert.equal(f.retries.length, 0);
      assert.equal(f.recoveredOnRetry, false);
      assert.ok(f.steps.some((s) => s.commandType === "repeat"));
    }
  });

  const exhausted = flowsByFile(corpus, "retry-exhausted");
  test(`${corpus}: exhausted retries are not a recovery`, { skip: exhausted.length === 0 && "no retry-exhausted flow" }, () => {
    for (const f of exhausted) {
      assert.equal(f.outcome, "failed");
      assert.equal(f.recoveredOnRetry, false);
      assert.ok(f.retries.every((r) => !r.recovered));
    }
  });
}

test("a retry block whose children do not split into attempts is not identifiable", () => {
  const flow = load([fixture("synthetic", "retry-unidentifiable")]).sessions[0]!.flows[0]!;
  assert.equal(flow.retries.length, 1);
  assert.equal(flow.retries[0]!.identifiable, false);
  assert.equal(flow.retries[0]!.recovered, false);
  assert.match(flow.retries[0]!.reason!, /restarted without a failed step/);
});

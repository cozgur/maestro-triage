// The whole real corpus parses, outcomes match the corpus job's expectations,
// and the parsed model matches its snapshot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "../src/index.ts";
import { fixture, matchSnapshot } from "./helpers.ts";

const corpora = readdirSync(fixture("corpus")).sort();

test("there is at least one corpus", () => {
  assert.ok(corpora.length > 0);
});

for (const name of corpora) {
  test(`corpus ${name} parses into the expected model`, () => {
    const dir = fixture("corpus", name);
    const result = load([join(dir, "test-output-dir"), join(dir, "default-dir")]);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.incomplete, []);
    assert.deepEqual(result.duplicates, []);
    assert.equal(result.sessions.length, 3);
    // default-dir holds only session logs, one per session.
    assert.equal(result.skipped.length, 3);
    assert.ok(result.skipped.every((s) => s.root === 1 && s.reason.startsWith("session log only")));

    const expected = (JSON.parse(readFileSync(join(dir, "expected.json"), "utf8")) as { outcomes: Record<string, string> })
      .outcomes;
    for (const session of result.sessions) {
      const files = session.flows.map((f) => f.fileName).sort();
      assert.deepEqual(files, Object.keys(expected).sort(), `${session.id}: flow files`);
      for (const flow of session.flows) {
        const want = expected[flow.fileName!];
        const got = flow.outcome === "passed" && flow.recoveredOnRetry ? "passedOnRetry" : flow.outcome;
        assert.equal(got, want, `${flow.folder}`);
        assert.equal(flow.platform, "android");
        assert.equal(flow.platformSource, "device-log");
        assert.equal(flow.identity.ambiguous, false, `${flow.folder} identity`);
      }
    }
    matchSnapshot(`corpus-${name}`, result);
  });
}

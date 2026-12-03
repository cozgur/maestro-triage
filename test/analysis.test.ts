// Analysis rules on synthetic and CP1 corpus inputs. The history corpus
// (ground truth by design) is covered in history.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { analyze, load } from "../src/index.ts";
import { normalizeTarget } from "../src/analyze/normalize.ts";
import { fixture } from "./helpers.ts";

const run = (...roots: string[]) => analyze(load(roots));

test("failure classes need stated evidence; otherwise unknown", () => {
  const a = run(fixture("synthetic", "classes"));
  const nameOf = new Map(a.flows.map((f) => [f.id, f.identity.flowName]));
  const cls = (name: string) => {
    const sig = a.signatures.find((s) => nameOf.get(s.flows[0]!) === name)!;
    assert.equal(sig.classes.length, 1);
    const c = sig.classes[0]!.class;
    return [c, a.classRules[c]];
  };
  assert.deepEqual(cls("crash"), ["app-crash", "the flow has a CRASH_REPORT artifact"]);
  assert.deepEqual(cls("anr"), ["anr", "the flow has an ANR_REPORT artifact"]);
  assert.equal(cls("timeout")[0], "timeout");
  assert.equal(cls("infra")[0], "driver-or-infrastructure");
  assert.deepEqual(cls("unknown"), ["unknown", "no rule matched the failing step's message or the flow's artifacts"]);
  for (const s of a.signatures) for (const c of s.classes) assert.ok((a.classRules[c.class] ?? "").length > 0);
});

test("a generated id in the message does not split a signature", () => {
  const a = run(fixture("synthetic", "signature-normalization"));
  assert.equal(a.signatures.length, 1);
  assert.equal(a.signatures[0]!.count, 2);
  assert.equal(a.signatures[0]!.message, 'Assertion is false: "Order <uuid>" is visible');
  assert.deepEqual(a.signatures[0]!.sessions, [1, 2]);
  // The flow ran in 2 sessions (≤ W) and failed in both: too little history to say new or recurring.
  assert.equal(a.signatures[0]!.status, "since-first-run");
});

test("an identity that is ambiguous in one session is never aggregated, in any session", () => {
  const a = run(fixture("synthetic", "history-ambiguous"));
  assert.ok(a.flows.every((f) => f.identity.flowName !== "login"));
  assert.deepEqual(
    a.ambiguous.map((x) => [x.session, x.folder.split("/").pop(), x.outcome]),
    [
      [1, "login", "passed"],
      [1, "login-2", "failed"],
      [2, "login", "passed"],
      [3, "login", "passed"],
    ],
  );
  // The failure of an ambiguous execution is not in any signature.
  assert.ok(a.ambiguous.every((x) => x.identity.flowName === "login" && x.id.length === 10));
  assert.ok(a.signatures.every((s) => s.flows.every((id) => a.flows.some((f) => f.id === id && f.identity.flowName !== "login"))));
  const home = a.flows.find((f) => f.identity.flowName === "home")!;
  assert.equal(home.health, "mixed-outcomes");
  assert.match(home.healthEvidence, /no build id \(run-meta\.json\), so flakiness cannot be claimed/);
  assert.equal(home.matchedBy, "name+file");
});

test("WARNED steps are warnings, never failures or signatures", () => {
  const dir = fixture("corpus", "android-api34-maestro-2.13.0", "test-output-dir");
  const a = run(dir);
  const repeat = a.flows.find((f) => f.identity.flowName === "repeat-loop")!;
  assert.equal(repeat.failed, 0);
  assert.equal(a.warnings.filter((w) => w.flow === repeat.id).length, 6);
  assert.ok(a.signatures.every((s) => !s.target.includes("Seeded optional miss")));
  assert.equal(a.totals.warnedSteps, 6);
  assert.equal(a.totals.failed, a.signatures.reduce((n, s) => n + s.count, 0));
});

test("an exhausted retry fails at its last attempt; the step identity folds attempts", () => {
  const a = run(join(fixture("corpus", "android-api34-maestro-2.13.0"), "test-output-dir"));
  const f = a.flows.find((x) => x.identity.flowName === "retry-exhausted")!;
  for (const e of f.executions) assert.equal(e.failingStep, 'retry:#1/assertCondition:visible text="Seeded retry miss"#1');
  // Each execution failed in 2 attempts; the folded step counts once per execution.
  const h = f.hotspots.find((x) => x.failed > 0)!;
  assert.deepEqual([h.reached, h.failed], [3, 3]);
  // A repeat runs its body twice per execution; reached still counts once per execution.
  const repeat = a.flows.find((x) => x.identity.flowName === "repeat-loop")!;
  assert.ok(repeat.hotspots.every((x) => x.reached === 3));
});

test("recovered on retry is reported per execution, not as flaky", () => {
  const a = run(join(fixture("corpus", "android-api34-maestro-2.13.0"), "test-output-dir"));
  const f = a.flows.find((x) => x.identity.flowName === "passes-on-retry")!;
  assert.equal(f.health, "passing");
  assert.equal(f.recoveredOnRetry, 3);
  assert.ok(f.executions.every((e) => e.recoveredOnRetry && e.outcome === "passed"));
});

test("failure classes are decided per execution; a signature can hold two classes", () => {
  const a = run(fixture("synthetic", "mixed-classes"));
  assert.equal(a.signatures.length, 1);
  assert.deepEqual(
    a.signatures[0]!.classes.map((c) => [c.class, c.count]),
    [
      ["app-crash", 1],
      ["element-not-found", 1],
    ],
  );
  const f = a.flows[0]!;
  assert.deepEqual(
    f.executions.map((e) => e.failureClass),
    ["element-not-found", "app-crash"],
  );
});

test("different assertTrue scripts are different targets", () => {
  const a = run(join(fixture("corpus", "android-api34-maestro-2.13.0"), "test-output-dir"));
  const f = a.flows.find((x) => x.identity.flowName === "passes-on-retry")!;
  assert.ok(f.hotspots.some((h) => h.step.includes("assertCondition:scriptCondition ${output.attempts >= 2}")));
});

test("selector targets keep their numbers: different order numbers are different signatures", () => {
  assert.notEqual(normalizeTarget("tapOnElement", 'text="Order 100001"'), normalizeTarget("tapOnElement", 'text="Order 100002"'));
  assert.equal(normalizeTarget("tapOnElement", 'text="Pay  now"'), 'text="Pay now"');
});

test("an onFlowComplete hook after a failure is neither a definition change nor the cause", () => {
  const a = run(fixture("synthetic", "hook-after-failure"));
  const f = a.flows[0]!;
  assert.deepEqual(f.definitionChanges, []);
  const failed = f.executions.find((e) => e.outcome === "failed")!;
  assert.equal(failed.failingStep, 'assertCondition:visible text="A"#1');
});

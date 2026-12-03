// Planted marker secrets must not reach the parsed model.
//
// Markers live in two places: the real corpora (the corpus job passes
// SECRET_MARKER via --env and MAESTRO_PLANTED_TOKEN via the shell; see
// ci/flows/corpus/secret-input.yaml) and the synthetic "secrets" fixture.
// CP3 extends this to the terminal, HTML and JSON outputs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "../src/index.ts";
import { maestroSlug, REDACTED_INPUT, Scrubber } from "../src/parse/secrets.ts";
import { assertNoLeak, fixture } from "./helpers.ts";

const REAL_MARKERS = ["mt-secret-marker-7f3a9c", "mt-planted-token-41d2e8"];
const SYNTHETIC_MARKERS = [
  "synthetic-marker-9b1e",
  "synthetic-planted-55aa",
  "synthetic-typed-77c3",
  'synthetic"quo\\te-31f0',
  "synthetic typed phrase with many words 5c2d",
  "synthABCDoverlap",
  "overlapEFGHsynth",
  "synthetic-runscript-a1b2",
];

function rawText(dir: string): string {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && (d.name === "commands.json" || d.name === "manifest.json"))
    .map((d) => readFileSync(join(d.parentPath, d.name), "utf8"))
    .join("\n");
}

test("synthetic markers are in the raw input but nowhere in the model", () => {
  const dir = fixture("synthetic", "secrets");
  const raw = rawText(dir);
  for (const m of SYNTHETIC_MARKERS) assert.ok(raw.includes(JSON.stringify(m).slice(1, -1)), `precondition: ${m} is in the raw input`);

  const result = load([dir]);
  for (const m of SYNTHETIC_MARKERS) assertNoLeak(result, m, maestroSlug(m));
  // Also no truncated slug of the typed phrase (Maestro cuts slugs at 40 characters).
  assertNoLeak(result, "synthetic_typed_phrase_with_ma");

  const flow = result.sessions[0]!.flows[0]!;
  assert.equal(flow.fileName, "secret-flow", "allowlisted MAESTRO_FILENAME is kept");
  // Script steps are described by their unevaluated script, not by "true"/"false".
  assert.equal(flow.steps.find((s) => s.commandType === "runScript")?.target, "scripts/check.js");
  assert.equal(flow.steps.at(-1)?.target, "scriptCondition ${output.ok === true}");
  assert.equal(flow.steps.find((s) => s.commandType === "inputText")?.target, REDACTED_INPUT);
  const failed = flow.steps.find((s) => s.status === "FAILED")!;
  assert.match(failed.error!.message, /\[redacted\]/);
  assert.deepEqual(failed.artifacts, [{ kind: "SCREENSHOT", path: null, dropped: "redacted" }]);
  assert.deepEqual(
    flow.artifacts.find((a) => a.kind === "TAKE_SCREENSHOT"),
    { kind: "TAKE_SCREENSHOT", path: null, dropped: "redacted" },
  );
});

test("no env value other than MAESTRO_FILENAME reaches the model", () => {
  const result = load([fixture("synthetic", "secrets")]);
  for (const v of ["emulator-5554", "API_TOKEN", "MAESTRO_PLANTED", "MAESTRO_DEVICE_UDID"]) assertNoLeak(result, v);
});

test("overlapping secrets are masked as one range", () => {
  const s = new Scrubber();
  s.add("abcdXYZW");
  s.add("XYZWefgh");
  assert.equal(s.scrub("1 abcdXYZWefgh 2"), "1 [redacted] 2");
  assert.equal(s.scrub("abcdXYZW and XYZWefgh"), "[redacted] and [redacted]");
});

test("the documented threshold: short values and true/false/null are not scrubbed", () => {
  const s = new Scrubber();
  for (const v of ["abc", "true", "FALSE", "null"]) s.add(v);
  assert.equal(s.scrub("abc true FALSE null"), "abc true FALSE null");
});

for (const name of readdirSync(fixture("corpus")).sort()) {
  test(`corpus ${name}: planted markers do not reach the model`, () => {
    const dir = fixture("corpus", name);
    const raw = rawText(dir);
    for (const m of REAL_MARKERS) assert.ok(raw.includes(m), `precondition: ${m} is planted in ${name}`);
    const result = load([join(dir, "test-output-dir"), join(dir, "default-dir")]);
    for (const m of REAL_MARKERS) assertNoLeak(result, m, maestroSlug(m));
  });
}

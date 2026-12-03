// Planted marker secrets must not reach the parsed model.
//
// Markers live in two places: the real corpus (the corpus job passes
// SECRET_MARKER via --env and MAESTRO_PLANTED_TOKEN via the shell; see
// ci/flows/corpus/secret-input.yaml) and the synthetic "secrets" fixture.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { load } from "../src/index.ts";
import { REDACTED_INPUT } from "../src/parse/secrets.ts";
import { fixture } from "./helpers.ts";

const REAL_MARKERS = ["mt-secret-marker-7f3a9c", "mt-planted-token-41d2e8"];
const SYNTHETIC_MARKERS = ["synthetic-marker-9b1e", "synthetic-planted-55aa", "synthetic-typed-77c3"];

function rawText(dir: string): string {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name === "commands.json")
    .map((d) => readFileSync(join(d.parentPath, d.name), "utf8"))
    .join("\n");
}

test("synthetic markers are in the raw input but nowhere in the model", () => {
  const dir = fixture("synthetic", "secrets");
  const raw = rawText(dir);
  for (const m of SYNTHETIC_MARKERS) assert.ok(raw.includes(m), `precondition: ${m} is in the raw input`);

  const result = load([dir]);
  const model = JSON.stringify(result);
  for (const m of SYNTHETIC_MARKERS) assert.ok(!model.includes(m), `${m} leaked into the model`);

  const flow = result.sessions[0]!.flows[0]!;
  assert.equal(flow.fileName, "secret-flow", "allowlisted MAESTRO_FILENAME is kept");
  assert.equal(flow.steps.find((s) => s.commandType === "inputText")?.target, REDACTED_INPUT);
  const failed = flow.steps.find((s) => s.status === "FAILED")!;
  assert.match(failed.error!.message, /\[redacted\]/);
  assert.deepEqual(failed.artifacts, [{ kind: "SCREENSHOT", path: null, dropped: "redacted" }]);
});

test("no env value other than MAESTRO_FILENAME reaches the model", () => {
  const result = load([fixture("synthetic", "secrets")]);
  const model = JSON.stringify(result);
  for (const v of ["emulator-5554", "API_TOKEN", "MAESTRO_PLANTED", "MAESTRO_DEVICE_UDID"]) {
    assert.ok(!model.includes(v), `${v} leaked into the model`);
  }
});

for (const name of readdirSync(fixture("corpus")).sort()) {
  const dir = fixture("corpus", name);
  const raw = rawText(dir);
  const planted = REAL_MARKERS.filter((m) => raw.includes(m));
  test(`corpus ${name}: planted markers do not reach the model`, { skip: planted.length === 0 && "no planted markers" }, () => {
    assert.deepEqual(planted, REAL_MARKERS, "both markers are planted");
    const roots = [join(dir, "test-output-dir"), join(dir, "default-dir")].filter((p) => existsSync(p));
    const model = JSON.stringify(load(roots));
    for (const m of REAL_MARKERS) assert.ok(!model.includes(m), `${m} leaked into the model`);
  });
}

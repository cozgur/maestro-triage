// CP0 gate check on a corpus folder (a --test-output-dir).
//
// usage: node scripts/ci/check-corpus.ts <test-output-dir> <expected.json> [--runs N]
//
// Fails (exit 1) unless:
//   - every flow folder has manifest.json and commands.json,
//   - every session holds each expected flow file exactly once (by MAESTRO_FILENAME),
//   - each flow's outcome matches expected.json,
//   - with --runs N, there are exactly N sessions,
//   - the corpus has at least one passed, one failed and one passedOnRetry flow.
//
// Outcome rules (a coarse check, not the CP1 parser):
//   failed        = some depth-0 step is FAILED
//   passedOnRetry = not failed, and every FAILED step has a retryCommand ancestor
//   passed        = no FAILED step at all
//   unexpected    = anything else (e.g. a FAILED step inside an optional runFlow)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

type Step = {
  command: Record<string, { env?: Record<string, string> }>;
  metadata: { status?: string; depth?: number };
};
type Outcome = "passed" | "failed" | "passedOnRetry" | "unexpected";

const [root, expectedPath, ...rest] = process.argv.slice(2);
if (!root || !expectedPath) {
  console.error("usage: check-corpus.ts <test-output-dir> <expected.json> [--runs N]");
  process.exit(2);
}
const runsFlag = rest.indexOf("--runs");
const runs = runsFlag >= 0 ? Number(rest[runsFlag + 1]) : undefined;
if (runs !== undefined && !(Number.isInteger(runs) && runs > 0)) {
  console.error("--runs needs a positive integer");
  process.exit(2);
}
const expected = (JSON.parse(readFileSync(expectedPath, "utf8")) as { outcomes: Record<string, Outcome> }).outcomes;

const problems: string[] = [];
const counts: Record<Outcome, number> = { passed: 0, failed: 0, passedOnRetry: 0, unexpected: 0 };

function outcomeOf(steps: Step[]): Outcome {
  const failedTop = steps.some((s) => s.metadata.status === "FAILED" && (s.metadata.depth ?? 0) === 0);
  if (failedTop) return "failed";
  // Ancestors by depth: the last step seen at depth d-1 is the parent of a step at depth d.
  const lastAtDepth: string[] = [];
  let anyFailed = false;
  let allFailedUnderRetry = true;
  for (const s of steps) {
    const depth = s.metadata.depth ?? 0;
    const type = Object.keys(s.command)[0] ?? "";
    lastAtDepth[depth] = type;
    lastAtDepth.length = depth + 1;
    if (s.metadata.status === "FAILED") {
      anyFailed = true;
      if (!lastAtDepth.slice(0, depth).includes("retryCommand")) allFailedUnderRetry = false;
    }
  }
  if (!anyFailed) return "passed";
  return allFailedUnderRetry ? "passedOnRetry" : "unexpected";
}

const sessions = readdirSync(root).filter((n) => statSync(join(root, n)).isDirectory()).sort();
if (runs !== undefined && sessions.length !== runs) problems.push(`expected ${runs} sessions, found ${sessions.length}`);

for (const session of sessions) {
  const seen: string[] = [];
  for (const flow of readdirSync(join(root, session)).sort()) {
    const dir = join(root, session, flow);
    if (!statSync(dir).isDirectory()) continue; // e.g. run-meta.json
    const id = `${session}/${flow}`;
    if (!existsSync(join(dir, "manifest.json")) || !existsSync(join(dir, "commands.json"))) {
      problems.push(`${id}: missing manifest.json or commands.json`);
      continue;
    }
    const steps = JSON.parse(readFileSync(join(dir, "commands.json"), "utf8")) as Step[];
    const fileName = steps[0]?.command["defineVariablesCommand"]?.env?.["MAESTRO_FILENAME"];
    const outcome = outcomeOf(steps);
    counts[outcome]++;
    console.log(`${id} (${fileName ?? "?"}): ${outcome}`);
    if (!fileName || !(fileName in expected)) {
      problems.push(`${id}: unknown flow file ${fileName ?? "(no MAESTRO_FILENAME)"}`);
      continue;
    }
    seen.push(fileName);
    if (expected[fileName] !== outcome) problems.push(`${id}: expected ${expected[fileName]}, got ${outcome}`);
  }
  for (const name of Object.keys(expected)) {
    const n = seen.filter((s) => s === name).length;
    if (n !== 1) problems.push(`${session}: flow file ${name} appears ${n} times`);
  }
}

if (counts.passed === 0 || counts.failed === 0 || counts.passedOnRetry === 0) {
  problems.push("corpus needs at least one passed, one failed and one passedOnRetry flow");
}

console.log(JSON.stringify(counts));
for (const p of problems) console.log(`PROBLEM: ${p}`);
console.log(problems.length === 0 ? "Corpus gate: OK" : "Corpus gate: FAILED");
process.exit(problems.length === 0 ? 0 : 1);

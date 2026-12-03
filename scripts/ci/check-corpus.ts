// CP0 gate check: the corpus must contain at least one passing flow, one
// failing flow and one flow that passed on retry. This is a coarse check on
// commands.json, not the parser (that is CP1).
//
// Rules used here:
//   failed          = some top-level step (depth 0) is FAILED
//   passed on retry = not failed, and some nested step (depth > 0) is FAILED
//   passed          = no FAILED step at all
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

type Step = { metadata: { status?: string; depth?: number } };

const root = process.argv[2];
if (!root) {
  console.error("usage: check-corpus.ts <test-output-dir>");
  process.exit(2);
}

const counts = { passed: 0, failed: 0, passedOnRetry: 0 };
for (const session of readdirSync(root).sort()) {
  for (const flow of readdirSync(join(root, session)).sort()) {
    const file = join(root, session, flow, "commands.json");
    if (!existsSync(join(root, session, flow, "manifest.json")) || !existsSync(file)) {
      console.log(`${session}/${flow}: missing manifest.json or commands.json`);
      continue;
    }
    const steps = JSON.parse(readFileSync(file, "utf8")) as Step[];
    const failedTop = steps.some((s) => s.metadata.status === "FAILED" && (s.metadata.depth ?? 0) === 0);
    const failedNested = steps.some((s) => s.metadata.status === "FAILED" && (s.metadata.depth ?? 0) > 0);
    const outcome = failedTop ? "failed" : failedNested ? "passedOnRetry" : "passed";
    counts[outcome]++;
    console.log(`${session}/${flow}: ${outcome}`);
  }
}

console.log(JSON.stringify(counts));
const ok = counts.passed > 0 && counts.failed > 0 && counts.passedOnRetry > 0;
console.log(ok ? "Corpus gate: OK" : "Corpus gate: FAILED");
process.exit(ok ? 0 : 1);

// Performance gate (CP3): the fixture corpus scaled to at least 500 flow
// executions is analysed, end to end through the built CLI (terminal + HTML
// + JSON), in under LIMIT_MS.
//
// usage: node scripts/ci/perf.ts   (after npm run build and npm run fixtures)
//
// Scaling: every history session (both variants) is copied COPIES times.
// Copies are not byte-identical (their command timestamps are shifted and
// their folder names differ), so duplicate detection keeps them.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const LIMIT_MS = 5000;
const COPIES = 3;
const ROOT = join(import.meta.dirname, "..", "..");
const remote = (
  JSON.parse(readFileSync(join(ROOT, "fixtures", "remote.json"), "utf8")) as { fixtures: { name: string; sha256: string; root: string }[] }
).fixtures.find((f) => f.name === "history")!;
const history = join(ROOT, ".cache", "fixtures", remote.sha256, remote.root);

const work = mkdtempSync(join(tmpdir(), "maestro-triage-perf-"));
const corpus = join(work, "tests");
let executions = 0;
let n = 0;
for (const variant of ["with-meta", "no-meta"]) {
  const src = join(history, variant, "test-output-dir");
  for (const session of readdirSync(src).sort()) {
    for (let copy = 0; copy < COPIES; copy++) {
      n++;
      const name = `2027-01-${String(1 + Math.floor(n / 24)).padStart(2, "0")}_${String(n % 24).padStart(2, "0")}0000`;
      const dest = join(corpus, name);
      cpSync(join(src, session), dest, { recursive: true });
      for (const flow of readdirSync(dest, { withFileTypes: true }).filter((d) => d.isDirectory())) {
        const file = join(dest, flow.name, "commands.json");
        const cmds = JSON.parse(readFileSync(file, "utf8")) as { metadata: { timestamp?: number } }[];
        for (const c of cmds) if (typeof c.metadata.timestamp === "number") c.metadata.timestamp += n * 1000;
        writeFileSync(file, JSON.stringify(cmds));
        executions++;
      }
    }
  }
}

const cli = join(ROOT, "dist", "src", "cli.js");
const started = performance.now();
const out = execFileSync(process.execPath, [cli, corpus, "--html", join(work, "r.html"), "--json", join(work, "r.json")], { encoding: "utf8" });
const ms = Math.round(performance.now() - started);
const analysed = (JSON.parse(readFileSync(join(work, "r.json"), "utf8")) as { analysis: { totals: { executions: number } } }).analysis.totals.executions;
rmSync(work, { recursive: true, force: true });

const line = `perf: ${analysed} flow executions (${executions} written) analysed end to end in ${ms} ms (limit ${LIMIT_MS} ms)`;
console.log(out.split("\n")[2] ?? "");
console.log(line);
if (process.env["GITHUB_STEP_SUMMARY"]) writeFileSync(process.env["GITHUB_STEP_SUMMARY"], `${line}\n`, { flag: "a" });
if (analysed < 500) {
  console.error(`expected at least 500 analysed executions, got ${analysed}`);
  process.exit(1);
}
if (ms >= LIMIT_MS) process.exit(1);

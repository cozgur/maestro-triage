// Copies a downloaded corpus into fixtures/, trimming device logs.
//
// usage: node scripts/fixtures/import-corpus.ts <src> <dest> <description>
//   <src>  folder holding `test-output-dir/` and `default-dir/` as downloaded
//          from the corpus workflow
//   <dest> fixture folder to create (must not exist)
//
// Every file is copied byte-exact, except files listed as DEVICE_LOG in a
// flow's manifest.json: those keep their first and last KEEP_LINES lines with
// a marker line in between. Each trimmed file is listed in <dest>/NOTES.md
// with its original size and SHA-256. manifest.json therefore no longer
// matches the trimmed file sizes; that is intended (see NOTES.md).
import { createHash } from "node:crypto";
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const KEEP_LINES = 200;
const [src, dest, description] = process.argv.slice(2);
if (!src || !dest || !description) {
  console.error("usage: import-corpus.ts <src> <dest> <description>");
  process.exit(2);
}
if (existsSync(dest)) {
  console.error(`${dest} already exists`);
  process.exit(2);
}

cpSync(src, dest, { recursive: true });

type Entry = { kind: string; relativePath: string };
const trimmed: string[] = [];

function walk(dir: string): void {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name === "manifest.json") trimFlow(dir);
  }
}

function trimFlow(flowDir: string): void {
  const manifest = JSON.parse(readFileSync(join(flowDir, "manifest.json"), "utf8")) as { entries?: Entry[] };
  for (const entry of manifest.entries ?? []) {
    if (entry.kind !== "DEVICE_LOG") continue;
    const file = join(flowDir, entry.relativePath);
    const original = readFileSync(file);
    const lines = original.toString("utf8").split("\n");
    if (lines.length <= KEEP_LINES * 2) continue;
    const removed = lines.length - KEEP_LINES * 2;
    const marker = `[maestro-triage fixture: ${removed} lines trimmed, see NOTES.md]`;
    const out = [...lines.slice(0, KEEP_LINES), marker, ...lines.slice(-KEEP_LINES)].join("\n");
    writeFileSync(file, out);
    const sha = createHash("sha256").update(original).digest("hex");
    trimmed.push(
      `| \`${relative(dest!, file)}\` | ${original.length} | \`${sha}\` | ${removed} | ${Buffer.byteLength(out)} |`,
    );
  }
}

walk(dest);

const notes = `# Fixture notes

${description}

## Trimmed device logs

Device logs (manifest kind \`DEVICE_LOG\`) are trimmed to their first and
last ${KEEP_LINES} lines, with one marker line in between:
\`[maestro-triage fixture: <N> lines trimmed, see NOTES.md]\`.
All other files, including every \`manifest.json\` and \`commands.json\`, are
byte-exact copies of Maestro's output. Because of the trimming, the
\`sizeBytes\` of DEVICE_LOG entries no longer matches the files.

| File | Original bytes | Original SHA-256 | Lines removed | Bytes now |
|------|---------------:|------------------|--------------:|----------:|
${trimmed.join("\n")}
`;
writeFileSync(join(dest, "NOTES.md"), notes);
console.log(`trimmed ${trimmed.length} files`);

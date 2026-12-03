// Copies a downloaded corpus into fixtures/, trimming device logs.
//
// usage: node scripts/fixtures/import-corpus.ts <src> <dest> <description>
//   <src>  folder holding `test-output-dir/` and `default-dir/` as downloaded
//          from the corpus workflow
//   <dest> fixture folder to create (must not exist)
//
// Every file is copied byte-exact, except files listed as DEVICE_LOG in a
// flow's manifest.json: those keep their first and last KEEP_LINES lines with
// a marker line in between. <dest>/SHA256SUMS lists the SHA-256 of every
// original file, so the byte-exact claim can be checked with
// `shasum -a 256 -c SHA256SUMS` (only the trimmed logs fail). Each trimmed
// file is listed in <dest>/NOTES.md. manifest.json sizeBytes no longer match
// the trimmed logs; that is intended.
import { createHash } from "node:crypto";
import { cpSync, existsSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const KEEP_LINES = 200;
const NEWLINE = 0x0a;
const [src, dest, description] = process.argv.slice(2);
if (!src || !dest || !description) {
  console.error("usage: import-corpus.ts <src> <dest> <description>");
  process.exit(2);
}
if (existsSync(dest)) {
  console.error(`${dest} already exists`);
  process.exit(2);
}

const sha256 = (data: Buffer): string => createHash("sha256").update(data).digest("hex");

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((d) => (d.isDirectory() ? listFiles(join(dir, d.name)) : [join(dir, d.name)]));
}

// Checksums of the originals, before anything is copied or trimmed.
const sums = listFiles(src).map((f) => `${sha256(readFileSync(f))}  ${relative(src, f).split(sep).join("/")}`);

cpSync(src, dest, { recursive: true });

/** Splits on 0x0A without decoding; a trailing newline does not count as an extra line. */
function splitLines(data: Buffer): Buffer[] {
  const lines: Buffer[] = [];
  let start = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] === NEWLINE) {
      lines.push(data.subarray(start, i + 1));
      start = i + 1;
    }
  }
  if (start < data.length) lines.push(data.subarray(start));
  return lines;
}

type Entry = { kind: string; relativePath: string };
const trimmed: string[] = [];

function trimFlow(flowDir: string): void {
  const root = realpathSync(flowDir);
  const manifest = JSON.parse(readFileSync(join(flowDir, "manifest.json"), "utf8")) as { entries?: Entry[] };
  for (const entry of manifest.entries ?? []) {
    if (entry.kind !== "DEVICE_LOG") continue;
    const file = resolve(flowDir, entry.relativePath);
    if (!existsSync(file) || !realpathSync(file).startsWith(root + sep)) {
      console.error(`skipping DEVICE_LOG outside its flow folder or missing: ${entry.relativePath}`);
      process.exitCode = 1;
      continue;
    }
    const original = readFileSync(file);
    const lines = splitLines(original);
    if (lines.length <= KEEP_LINES * 2) continue;
    const removed = lines.length - KEEP_LINES * 2;
    const marker = Buffer.from(`[maestro-triage fixture: ${removed} lines trimmed, see NOTES.md]\n`);
    const out = Buffer.concat([...lines.slice(0, KEEP_LINES), marker, ...lines.slice(-KEEP_LINES)]);
    writeFileSync(file, out);
    trimmed.push(
      `| \`${relative(dest!, file).split(sep).join("/")}\` | ${original.length} | \`${sha256(original)}\` | ${removed} | ${out.length} |`,
    );
  }
}

for (const file of listFiles(dest)) {
  if (file.endsWith(`${sep}manifest.json`)) trimFlow(resolve(file, ".."));
}

writeFileSync(join(dest, "SHA256SUMS"), sums.join("\n") + "\n");

const notes = `# Fixture notes

${description}

## Integrity

\`SHA256SUMS\` lists the SHA-256 of every original file. Check with
\`shasum -a 256 -c SHA256SUMS\` from this folder: every file passes except the
trimmed device logs below.

## Trimmed device logs

Device logs (manifest kind \`DEVICE_LOG\`) keep their first and last
${KEEP_LINES} lines, with one marker line in between:
\`[maestro-triage fixture: <N> lines trimmed, see NOTES.md]\`.
All other files, including every \`manifest.json\` and \`commands.json\`, are
byte-exact copies of Maestro's output. Because of the trimming, the
\`sizeBytes\` of DEVICE_LOG entries no longer matches the files.

| File | Original bytes | Original SHA-256 | Lines removed | Bytes now |
|------|---------------:|------------------|--------------:|----------:|
${trimmed.join("\n")}
`;
writeFileSync(join(dest, "NOTES.md"), notes);
console.log(`trimmed ${trimmed.length} files, ${sums.length} checksums`);

// Fetches the fixtures listed in fixtures/remote.json into
// .cache/fixtures/<sha256>/, verifying each archive's SHA-256 before it is
// unpacked. Already present fixtures are left alone, so a cached CI run or a
// second local run makes no network calls.
//
// usage: node scripts/fixtures/fetch.ts
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface Remote {
  name: string;
  url: string;
  sha256: string;
  root: string;
}

const repo = join(import.meta.dirname, "..", "..");
const { fixtures } = JSON.parse(readFileSync(join(repo, "fixtures", "remote.json"), "utf8")) as { fixtures: Remote[] };

for (const f of fixtures) {
  const dir = join(repo, ".cache", "fixtures", f.sha256);
  if (existsSync(join(dir, ".complete"))) {
    console.log(`${f.name}: cached`);
    continue;
  }
  console.log(`${f.name}: downloading ${f.url}`);
  const res = await fetch(f.url);
  if (!res.ok) throw new Error(`${f.name}: HTTP ${res.status} for ${f.url}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (sha !== f.sha256) throw new Error(`${f.name}: SHA-256 mismatch: expected ${f.sha256}, got ${sha}`);
  const tmp = `${dir}.tmp`;
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, "archive.tar.gz"), bytes);
  execFileSync("tar", ["-xzf", "archive.tar.gz"], { cwd: tmp });
  rmSync(join(tmp, "archive.tar.gz"));
  if (!existsSync(join(tmp, f.root))) throw new Error(`${f.name}: archive has no ${f.root}/`);
  writeFileSync(join(tmp, ".complete"), `${f.sha256}\n`);
  rmSync(dir, { recursive: true, force: true });
  renameSync(tmp, dir);
  console.log(`${f.name}: ok (${bytes.length} bytes, SHA-256 verified)`);
}

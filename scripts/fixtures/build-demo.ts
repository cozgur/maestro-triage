// Builds demo/corpus, the small corpus bundled in the npm package for
// `maestro-triage demo`, from the demo fixture (fixtures/remote.json "demo").
// Not committed: it is derived at pack time (prepack) and listed in "files".
//
// Kept per flow: commands.json and manifest.json (byte-exact except that the
// manifest lists only commands.json), and each session's run-meta.json.
// Layout: demo/corpus/<platform>/<session>/<flow>; each platform is one input.
// Screenshots, hierarchies and logs are left out to keep the package small.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const remote = (
  JSON.parse(readFileSync(join(ROOT, "fixtures", "remote.json"), "utf8")) as { fixtures: { name: string; sha256: string; root: string }[] }
).fixtures.find((f) => f.name === "demo");
if (!remote) throw new Error('fixtures/remote.json has no "demo" fixture');
const source = join(ROOT, ".cache", "fixtures", remote.sha256, remote.root);
if (!existsSync(source)) throw new Error("demo fixture missing; run: npm run fixtures");
const target = join(ROOT, "demo", "corpus");
rmSync(join(ROOT, "demo"), { recursive: true, force: true });

const dirs = (d: string): string[] => readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
let flows = 0;
for (const platform of dirs(source)) {
  for (const session of dirs(join(source, platform))) {
    const from = join(source, platform, session);
    const to = join(target, platform, session);
    mkdirSync(to, { recursive: true });
    if (existsSync(join(from, "run-meta.json"))) cpSync(join(from, "run-meta.json"), join(to, "run-meta.json"));
    for (const flow of dirs(from)) {
      mkdirSync(join(to, flow), { recursive: true });
      cpSync(join(from, flow, "commands.json"), join(to, flow, "commands.json"));
      const manifest = JSON.parse(readFileSync(join(from, flow, "manifest.json"), "utf8")) as { entries?: { kind: string }[] };
      // Only commands.json is kept; the platform comes from run-meta.json.
      manifest.entries = (manifest.entries ?? []).filter((e) => e.kind === "COMMAND_METADATA");
      writeFileSync(join(to, flow, "manifest.json"), JSON.stringify(manifest, null, 2));
      flows++;
    }
  }
}
writeFileSync(
  join(ROOT, "demo", "NOTES.md"),
  `# Bundled demo corpus\n\nDerived from the demo fixture (${remote.sha256}) by scripts/fixtures/build-demo.ts: real Maestro 2.13.0 output from the Settings demo suite (ci/flows/demo), ${flows} flow runs. Only commands.json, the manifest (listing the files kept) and run-meta.json are kept; screenshots and logs are left out.\n`,
);
console.log(`demo/corpus: ${flows} flow runs`);

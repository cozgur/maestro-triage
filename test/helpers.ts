import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Repo root, found from this file whether it runs from test/ or dist/test/. */
export const repoRoot = ((): string => {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(dir, "package.json"))) {
    const up = dirname(dir);
    if (up === dir) throw new Error("package.json not found");
    dir = up;
  }
  return dir;
})();

export const fixture = (...parts: string[]): string => join(repoRoot, "fixtures", ...parts);

/**
 * Compares value with test/snapshots/<name>.json. Run with
 * UPDATE_SNAPSHOTS=1 to write the snapshot instead.
 */
export function matchSnapshot(name: string, value: unknown): void {
  const file = join(repoRoot, "test", "snapshots", `${name}.json`);
  const actual = JSON.stringify(value, null, 2) + "\n";
  if (process.env["UPDATE_SNAPSHOTS"] === "1") {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, actual);
    return;
  }
  assert.ok(existsSync(file), `snapshot ${name} is missing; run with UPDATE_SNAPSHOTS=1`);
  assert.equal(actual, readFileSync(file, "utf8"), `snapshot ${name} differs`);
}

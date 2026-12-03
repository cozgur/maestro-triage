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

/** Every string value in a JSON-like value (keys included), for leak checks. */
export function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) allStrings(v, out);
  else if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      out.push(k);
      allStrings(v, out);
    }
  }
  return out;
}

/** Fails if any string in value contains needle, also in JSON-escaped or Maestro-slug form. */
export function assertNoLeak(value: unknown, needle: string, slugForm?: string): void {
  const forms = [needle, JSON.stringify(needle).slice(1, -1)];
  if (slugForm) forms.push(slugForm);
  const strings = allStrings(value);
  for (const f of forms) {
    const hit = strings.find((s) => s.includes(f));
    assert.equal(hit, undefined, `leak of ${JSON.stringify(needle)} as ${JSON.stringify(f)} in ${JSON.stringify(hit)}`);
  }
  assert.ok(!JSON.stringify(value).includes(needle), `leak of ${JSON.stringify(needle)} in serialized model`);
}

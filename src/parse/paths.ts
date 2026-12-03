// Path safety: a relativePath from Maestro's artifacts must stay inside its
// flow folder, also after resolving symlinks. Nothing is read from a rejected
// path; the rejection reason quotes it (callers scrub notes for secrets).
import { existsSync, lstatSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";

export type SafePath = { ok: true; abs: string; exists: boolean } | { ok: false; reason: string };

/** candidate is strictly inside root (both already resolved). */
export function isInside(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return rel !== "" && rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}

function lexists(p: string): boolean {
  try {
    lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

export function resolveInside(baseDir: string, relativePath: string): SafePath {
  if (relativePath.length === 0) return { ok: false, reason: "empty path" };
  if (isAbsolute(relativePath) || /^[a-zA-Z]:[\\/]/.test(relativePath)) {
    return { ok: false, reason: `absolute path ${JSON.stringify(relativePath)}` };
  }
  if (relativePath.includes("\0")) return { ok: false, reason: "path contains a NUL byte" };
  const root = realpathSync(baseDir);
  const abs = resolve(root, relativePath);
  if (!isInside(root, abs)) return { ok: false, reason: `path ${JSON.stringify(relativePath)} leaves the folder` };
  if (!existsSync(abs)) {
    if (lexists(abs)) return { ok: false, reason: `path ${JSON.stringify(relativePath)} is a dangling symlink` };
    // Missing: the nearest existing ancestor must still resolve inside.
    let parent = dirname(abs);
    while (!existsSync(parent)) parent = dirname(parent);
    const realParent = realpathSync(parent);
    if (realParent !== root && !isInside(root, realParent)) {
      return { ok: false, reason: `path ${JSON.stringify(relativePath)} resolves outside the folder (symlink)` };
    }
    return { ok: true, abs, exists: false };
  }
  const real = realpathSync(abs);
  if (!isInside(root, real)) {
    return { ok: false, reason: `path ${JSON.stringify(relativePath)} resolves outside the folder (symlink)` };
  }
  return { ok: true, abs: real, exists: true };
}

/** Root-relative path with "/" separators. */
export function toRootRelative(root: string, abs: string): string {
  const rel = relative(realpathSync(root), abs);
  return rel === "" ? "." : rel.split(sep).join("/");
}

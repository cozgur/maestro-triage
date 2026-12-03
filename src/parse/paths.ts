// Path safety: a relativePath from Maestro's artifacts must stay inside its
// flow folder, also after resolving symlinks.
import { existsSync, realpathSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";

export type SafePath = { ok: true; abs: string; exists: boolean } | { ok: false; reason: string };

function inside(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

export function resolveInside(flowDir: string, relativePath: string): SafePath {
  if (relativePath.length === 0) return { ok: false, reason: "empty path" };
  if (isAbsolute(relativePath) || /^[a-zA-Z]:[\\/]/.test(relativePath)) {
    return { ok: false, reason: `absolute path ${JSON.stringify(relativePath)}` };
  }
  if (relativePath.includes("\0")) return { ok: false, reason: "path contains a NUL byte" };
  const root = realpathSync(flowDir);
  const abs = resolve(root, relativePath);
  if (!inside(root, abs)) return { ok: false, reason: `path ${JSON.stringify(relativePath)} leaves the flow folder` };
  if (!existsSync(abs)) {
    // A dangling symlink also lands here; nothing is read from it.
    return { ok: true, abs, exists: false };
  }
  const real = realpathSync(abs);
  if (!inside(root, real)) {
    return { ok: false, reason: `path ${JSON.stringify(relativePath)} resolves outside the flow folder (symlink)` };
  }
  return { ok: true, abs: real, exists: true };
}

/** Root-relative path with "/" separators. */
export function toRootRelative(root: string, abs: string): string {
  const rel = relative(realpathSync(root), abs);
  return rel === "" ? "." : rel.split(sep).join("/");
}

// run-meta.json: optional, written by CI into a session folder.
// Schema: schemas/run-meta.v1.schema.json, documented in docs/run-meta.md.
import { readFileSync, statSync } from "node:fs";
import type { Platform, RunMeta } from "../model.ts";
import { resolveInside } from "./paths.ts";

export const RUN_META_FILE = "run-meta.json";
const FIELDS = ["commit", "branch", "buildId", "suiteLabel", "deviceModel", "osVersion"] as const;

/** Returns null when the file is absent; notes describe ignored or invalid content. */
export function readRunMeta(sessionDir: string, notes: string[]): RunMeta | null {
  const safe = resolveInside(sessionDir, RUN_META_FILE);
  if (!safe.ok) {
    notes.push(`${RUN_META_FILE} ignored: ${safe.reason}`);
    return null;
  }
  if (!safe.exists) return null;
  if (!statSync(safe.abs).isFile()) {
    notes.push(`${RUN_META_FILE} is not a file; ignored`);
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(safe.abs, "utf8"));
  } catch {
    notes.push(`${RUN_META_FILE} is not valid JSON; ignored`);
    return null;
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    notes.push(`${RUN_META_FILE} is not a JSON object; ignored`);
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (obj["version"] !== 1) {
    notes.push(`${RUN_META_FILE} has unsupported version ${JSON.stringify(obj["version"] ?? null)}; ignored`);
    return null;
  }
  const text = (key: string): string | null => {
    const v = obj[key];
    if (v === undefined || v === null) return null;
    if (typeof v !== "string" || v === "") {
      notes.push(`${RUN_META_FILE}: ${key} is not a non-empty string; ignored`);
      return null;
    }
    return v;
  };
  const meta: RunMeta = {
    commit: null,
    branch: null,
    buildId: null,
    suiteLabel: null,
    platform: null,
    deviceModel: null,
    osVersion: null,
  };
  for (const f of FIELDS) meta[f] = text(f);
  const p = text("platform");
  if (p !== null) {
    // Exact values only, as in schemas/run-meta.v1.schema.json.
    if (p === "android" || p === "ios") meta.platform = p satisfies Platform;
    else notes.push(`${RUN_META_FILE}: platform ${JSON.stringify(p)} is not "android" or "ios"; ignored`);
  }
  return meta;
}

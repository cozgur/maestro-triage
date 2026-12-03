// run-meta.json: optional, written by CI into a session folder.
// Schema: schemas/run-meta.v1.schema.json, documented in docs/run-meta.md.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Platform, RunMeta } from "../model.ts";

export const RUN_META_FILE = "run-meta.json";
const FIELDS = ["commit", "branch", "buildId", "suiteLabel", "deviceModel", "osVersion"] as const;

/** Returns null when the file is absent; notes describe ignored or invalid content. */
export function readRunMeta(sessionDir: string, notes: string[]): RunMeta | null {
  const file = join(sessionDir, RUN_META_FILE);
  if (!existsSync(file)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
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
    if (typeof v !== "string" || v.trim() === "") {
      notes.push(`${RUN_META_FILE}: ${key} is not a non-empty string; ignored`);
      return null;
    }
    return v.trim();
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
    const lower = p.toLowerCase();
    if (lower === "android" || lower === "ios") meta.platform = lower as Platform;
    else notes.push(`${RUN_META_FILE}: platform ${JSON.stringify(p)} is not "android" or "ios"; ignored`);
  }
  return meta;
}

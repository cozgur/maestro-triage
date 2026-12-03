// manifest.json: the documented contract of a Maestro flow bundle.
// Versioning lives only in the $schema URL path (docs/facts.md §2.2).
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { resolveInside } from "./paths.ts";

export const SUPPORTED_MANIFEST_VERSIONS: readonly number[] = [1];
const SCHEMA_URL = /^https:\/\/storage\.googleapis\.com\/maestro-schemas\/artifact-manifest\/v(\d+)\.schema\.json$/;

/** Kinds known in v1. Others are skipped with a note (additive kinds are allowed by the contract). */
export const KNOWN_KINDS: ReadonlySet<string> = new Set([
  "SCREENSHOT",
  "TAKE_SCREENSHOT",
  "SCREENSHOT_DIFF",
  "SCREEN_RECORDING",
  "START_SCREEN_RECORDING",
  "SCREEN_HIERARCHY",
  "COMMAND_METADATA",
  "MAESTRO_LOG",
  "DEVICE_LOG",
  "CRASH_REPORT",
  "ANR_REPORT",
  "AI_ANALYSIS",
]);

export class UnsupportedManifestError extends Error {}

export interface ManifestEntry {
  kind: string;
  relativePath: string;
  /** Absolute, checked path; null when the entry was rejected. */
  abs: string | null;
  exists: boolean;
  isDirectory: boolean;
  sizeBytes: number | null;
  metadata: Record<string, string>;
}

export interface Manifest {
  version: number;
  entries: ManifestEntry[];
  notes: string[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Reads and checks <flowDir>/manifest.json. Throws UnsupportedManifestError for an unknown schema. */
export function readManifest(flowDir: string, displayPath: string): Manifest {
  const raw: unknown = JSON.parse(readFileSync(join(flowDir, "manifest.json"), "utf8"));
  if (!isRecord(raw)) throw new UnsupportedManifestError(`${displayPath}/manifest.json is not a JSON object`);
  const schema = raw["$schema"];
  const match = typeof schema === "string" ? SCHEMA_URL.exec(schema) : null;
  const version = match ? Number(match[1]) : NaN;
  if (!SUPPORTED_MANIFEST_VERSIONS.includes(version)) {
    throw new UnsupportedManifestError(
      `${displayPath}/manifest.json has an unsupported $schema ${JSON.stringify(schema ?? null)}. ` +
        `maestro-triage reads Maestro artifact-manifest v${SUPPORTED_MANIFEST_VERSIONS.join(", v")} ` +
        `(see docs/facts.md for the tested Maestro versions).`,
    );
  }

  const notes: string[] = [];
  const entries: ManifestEntry[] = [];
  const list = raw["entries"] ?? [];
  if (!Array.isArray(list)) throw new UnsupportedManifestError(`${displayPath}/manifest.json: "entries" is not an array`);
  for (const item of list) {
    if (!isRecord(item) || typeof item["kind"] !== "string" || typeof item["relativePath"] !== "string") {
      notes.push("manifest entry without kind or relativePath skipped");
      continue;
    }
    const kind = item["kind"];
    const relativePath = item["relativePath"];
    if (!KNOWN_KINDS.has(kind)) {
      notes.push(`unknown manifest kind ${kind} skipped`);
      continue;
    }
    const metadata: Record<string, string> = {};
    if (isRecord(item["metadata"])) {
      for (const [k, v] of Object.entries(item["metadata"])) if (typeof v === "string") metadata[k] = v;
    }
    const sizeBytes = typeof item["sizeBytes"] === "number" ? item["sizeBytes"] : null;
    const safe = resolveInside(flowDir, relativePath);
    if (!safe.ok) {
      notes.push(`rejected ${kind} entry: ${safe.reason}`);
      entries.push({ kind, relativePath, abs: null, exists: false, isDirectory: false, sizeBytes, metadata });
      continue;
    }
    let isDirectory = false;
    if (safe.exists) {
      const st = statSync(safe.abs);
      isDirectory = st.isDirectory();
      if (sizeBytes !== null && st.isFile() && st.size !== sizeBytes) {
        notes.push(`size mismatch for ${relativePath}: manifest ${sizeBytes} bytes, file ${st.size} bytes`);
      }
    } else {
      notes.push(`missing ${kind} artifact ${relativePath}`);
    }
    entries.push({ kind, relativePath, abs: safe.abs, exists: safe.exists, isDirectory, sizeBytes, metadata });
  }
  return { version, entries, notes };
}

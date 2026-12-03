// Loads Maestro output folders into the run model.
//
// An input root may be a test output root (holding session folders), a
// single session folder, or a single flow folder. Input folders are only read.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type {
  DuplicateSession,
  FlowExecution,
  IncompleteSession,
  LoadResult,
  Platform,
  RunMeta,
  Session,
  SkippedFolder,
} from "../model.ts";
import { InvalidCommandsError, parseCommands } from "./commands.ts";
import { readManifest, UnsupportedManifestError } from "./manifest.ts";
import { toRootRelative } from "./paths.ts";
import { readRunMeta } from "./runMeta.ts";
import { Scrubber } from "./secrets.ts";

const SESSION_NAME = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})$/;
const OLD_LAYOUT = /^commands-\(.*\)\.json$/;

const isDir = (p: string): boolean => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};
const sortedDirs = (dir: string): string[] =>
  readdirSync(dir)
    .filter((n) => isDir(join(dir, n)))
    .sort();

/** A folder is a flow folder when it holds manifest.json or commands.json. */
const looksLikeFlow = (dir: string): boolean =>
  existsSync(join(dir, "manifest.json")) || existsSync(join(dir, "commands.json"));

function platformFromDeviceLog(sources: string[]): Platform {
  if (sources.includes("emulator")) return "android";
  if (sources.includes("simulator") || sources.includes("xctest")) return "ios";
  return "unknown";
}

interface FlowLoad {
  flow?: FlowExecution;
  incomplete?: string;
  error?: string;
  fingerprint: string;
}

function loadFlow(root: string, flowDir: string, runMeta: RunMeta | null): FlowLoad {
  const display = toRootRelative(root, realpathSync(flowDir));
  const hash = createHash("sha256");
  if (!existsSync(join(flowDir, "manifest.json"))) {
    return { incomplete: `${display}: no manifest.json (the flow did not finish)`, fingerprint: "" };
  }
  let manifest;
  try {
    const bytes = readFileSync(join(flowDir, "manifest.json"));
    hash.update(bytes);
    manifest = readManifest(flowDir, display);
  } catch (e) {
    if (e instanceof UnsupportedManifestError) return { error: e.message, fingerprint: "" };
    return { incomplete: `${display}: manifest.json is not valid JSON`, fingerprint: "" };
  }
  const commandsEntry = manifest.entries.find((e) => e.kind === "COMMAND_METADATA" && e.abs !== null && e.exists);
  if (!commandsEntry || commandsEntry.abs === null) {
    return { incomplete: `${display}: no readable commands.json listed in manifest.json`, fingerprint: "" };
  }
  const scrubber = new Scrubber();
  let parsed;
  try {
    const bytes = readFileSync(commandsEntry.abs);
    hash.update(bytes);
    parsed = parseCommands(JSON.parse(bytes.toString("utf8")), flowDir, root, scrubber);
  } catch (e) {
    const why = e instanceof InvalidCommandsError ? e.message : "not valid JSON";
    return { incomplete: `${display}: commands.json ${why}`, fingerprint: "" };
  }
  const { steps, retries, env } = parsed;
  if (steps.length === 0) return { incomplete: `${display}: commands.json has no steps`, fingerprint: "" };
  const unfinished = steps.find((s) => s.status === "RUNNING" || s.status === "PENDING");
  if (unfinished) return { incomplete: `${display}: step ${unfinished.seq} is still ${unfinished.status}`, fingerprint: "" };

  const notes = [...manifest.notes];
  // Only device logs that passed the path check and exist count as evidence.
  const sources = manifest.entries
    .filter((e) => e.kind === "DEVICE_LOG" && e.abs !== null && e.exists)
    .map((e) => e.metadata["source"] ?? "");
  let platform = platformFromDeviceLog(sources);
  let platformSource: FlowExecution["platformSource"] = platform === "unknown" ? "none" : "device-log";
  if (platform === "unknown" && runMeta?.platform) {
    platform = runMeta.platform;
    platformSource = "run-meta";
  } else if (platform !== "unknown" && runMeta?.platform && runMeta.platform !== platform) {
    notes.push(`run-meta.json says ${runMeta.platform}, device log says ${platform}; using the device log`);
  }

  const artifacts = manifest.entries.map((e) =>
    e.abs === null
      ? { kind: e.kind, path: null, dropped: "unsafe-path" as const }
      : e.exists
        ? { kind: e.kind, path: toRootRelative(root, e.abs) }
        : { kind: e.kind, path: null, dropped: "missing" as const },
  );

  const startedAtMs = steps.find((s) => s.startedAtMs !== null)?.startedAtMs ?? null;
  const ends = steps.map((s) => (s.startedAtMs ?? 0) + (s.durationMs ?? 0)).filter((n) => n > 0);
  const durationMs = startedAtMs !== null && ends.length > 0 ? Math.max(...ends) - startedAtMs : null;
  return {
    fingerprint: hash.digest("hex"),
    flow: {
      folder: display,
      flowName: basename(flowDir), // collision suffixes are handled per session
      nameSource: "folder",
      fileName: env["MAESTRO_FILENAME"] ?? null,
      platform,
      platformSource,
      identity: { key: "", matchedBy: "name", ambiguous: false },
      outcome: steps.some((s) => s.depth === 0 && s.status === "FAILED") ? "failed" : "passed",
      recoveredOnRetry: retries.some((r) => r.recovered),
      warnedSteps: steps.filter((s) => s.status === "WARNED").length,
      startedAtMs,
      durationMs,
      steps,
      retries,
      artifacts,
      notes,
    },
  };
}

/**
 * Maestro names a flow folder after the flow and appends "-2", "-3"… when the
 * name is taken in the session (docs/facts.md §8.2). A "-N" suffix is removed
 * only when the base name and every lower number exist in the same session.
 */
function assignIdentities(flows: FlowExecution[], suiteLabel: string | null): void {
  const names = new Set(flows.map((f) => basename(f.folder)));
  for (const f of flows) {
    const folder = basename(f.folder);
    const m = /^(.*)-(\d+)$/.exec(folder);
    if (m && Number(m[2]) >= 2) {
      const base = m[1]!;
      let all = names.has(base);
      for (let n = 2; all && n < Number(m[2]); n++) all = names.has(`${base}-${n}`);
      if (all) {
        f.flowName = base;
        f.nameSource = "folder-suffix-removed";
      }
    }
    const parts = [suiteLabel ?? "", f.platform, f.flowName, f.fileName ?? ""];
    f.identity = {
      key: JSON.stringify(parts),
      matchedBy: f.fileName === null ? "name" : "name+file",
      ambiguous: false,
    };
  }
  const byKey = new Map<string, FlowExecution[]>();
  for (const f of flows) byKey.set(f.identity.key, [...(byKey.get(f.identity.key) ?? []), f]);
  for (const group of byKey.values()) {
    if (group.length > 1) for (const f of group) f.identity.ambiguous = true;
  }
}

function startedAtLocal(id: string): string | null {
  const m = SESSION_NAME.exec(id);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : null;
}

export function load(roots: readonly string[]): LoadResult {
  const result: LoadResult = { sessions: [], incomplete: [], duplicates: [], skipped: [], errors: [] };
  const seen = new Map<string, string>();

  roots.forEach((rootArg, rootIndex) => {
    const root = realpathSync(rootArg);
    if (looksLikeFlow(root)) {
      result.skipped.push({ root: rootIndex, folder: ".", reason: "a single flow folder; pass its session folder" });
      return;
    }
    const children = sortedDirs(root);
    const sessionDirs = children.some((c) => looksLikeFlow(join(root, c))) ? [root] : children.map((c) => join(root, c));

    for (const sessionDir of sessionDirs) {
      const folder = toRootRelative(root, sessionDir);
      const id = basename(sessionDir);
      const flowDirs = sortedDirs(sessionDir).map((d) => join(sessionDir, d));
      const skip = (reason: string): void => {
        result.skipped.push({ root: rootIndex, folder, reason } satisfies SkippedFolder);
      };
      if (flowDirs.length === 0) {
        const files = readdirSync(sessionDir);
        if (files.some((f) => OLD_LAYOUT.test(f))) skip("pre-2.7.0 output layout (commands-(<flow>).json); not supported");
        else if (files.includes("maestro.log")) skip("session log only (flows were written to --test-output-dir)");
        else skip("no flow folders");
        continue;
      }

      const notes: string[] = [];
      const runMeta = readRunMeta(sessionDir, notes);
      const loads = flowDirs.map((d) => loadFlow(root, d, runMeta));
      const errors = loads.flatMap((l) => (l.error ? [l.error] : []));
      const reasons = loads.flatMap((l) => (l.incomplete ? [l.incomplete] : []));
      result.errors.push(...errors);
      if (errors.length > 0 || reasons.length > 0) {
        result.incomplete.push({ root: rootIndex, id, folder, reasons: [...errors, ...reasons] } satisfies IncompleteSession);
        continue;
      }

      const fingerprint = createHash("sha256")
        .update(id)
        .update(loads.map((l) => l.fingerprint).join(","))
        .digest("hex");
      const first = seen.get(fingerprint);
      if (first !== undefined) {
        result.duplicates.push({ root: rootIndex, id, folder, duplicateOf: first } satisfies DuplicateSession);
        continue;
      }
      seen.set(fingerprint, `${rootIndex}:${folder}`);

      const flows = loads.map((l) => l.flow!);
      assignIdentities(flows, runMeta?.suiteLabel ?? null);
      result.sessions.push({
        root: rootIndex,
        id,
        folder,
        startedAtLocal: startedAtLocal(id),
        runMeta,
        flows,
        notes,
      } satisfies Session);
    }
  });
  return result;
}

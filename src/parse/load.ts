// Loads Maestro output folders into the run model.
//
// An input root may be a test output root (holding session folders) or a
// single session folder. Input folders are only read. Symlinked session and
// flow folders are skipped; every file is read through the path check.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type {
  ArtifactRef,
  DuplicateSession,
  FlowExecution,
  IncompleteSession,
  LoadResult,
  Platform,
  RunMeta,
  Session,
} from "../model.ts";
import { InvalidCommandsError, parseCommands } from "./commands.ts";
import { MalformedManifestError, parseManifest, UnsupportedManifestError } from "./manifest.ts";
import { resolveInside, toRootRelative } from "./paths.ts";
import { readRunMeta } from "./runMeta.ts";
import { Scrubber } from "./secrets.ts";

const SESSION_NAME = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})$/;
const OLD_LAYOUT = /^commands-\(.*\)\.json$/;
const IGNORED_DIRS = /^(\.|__MACOSX$)/;

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Real (non-symlink) directories inside dir, sorted; symlinked ones are reported. */
function childDirs(dir: string, onSymlink: (name: string) => void): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (IGNORED_DIRS.test(name)) continue;
    const st = lstatSync(join(dir, name));
    if (st.isSymbolicLink()) {
      if (existsSync(join(dir, name)) && statSync(join(dir, name)).isDirectory()) onSymlink(name);
    } else if (st.isDirectory()) out.push(name);
  }
  return out;
}

/** A folder is a flow folder when it holds manifest.json, commands.json or logs/. */
const looksLikeFlow = (dir: string): boolean =>
  ["manifest.json", "commands.json", "logs"].some((n) => existsSync(join(dir, n)));

function platformFromDeviceLog(sources: string[]): Platform {
  if (sources.includes("emulator")) return "android";
  if (sources.includes("simulator") || sources.includes("xctest")) return "ios";
  return "unknown";
}

interface FlowLoad {
  flow?: FlowExecution;
  incomplete?: string;
  error?: string;
}

/** Bytes that identify a flow folder for duplicate detection (no folder paths). */
function flowFingerprint(flowDir: string): string {
  const h = createHash("sha256").update(basename(flowDir));
  for (const name of ["manifest.json", "commands.json"]) {
    const safe = resolveInside(flowDir, name);
    if (safe.ok && safe.exists && statSync(safe.abs).isFile()) h.update(name).update(readFileSync(safe.abs));
    else h.update(`${name}:absent`);
  }
  return h.digest("hex");
}

function readFlowFile(flowDir: string, name: string): Buffer | string {
  const safe = resolveInside(flowDir, name);
  if (!safe.ok) return `${name} rejected: ${safe.reason}`;
  if (!safe.exists) return `no ${name}`;
  if (!statSync(safe.abs).isFile()) return `${name} is not a file`;
  return readFileSync(safe.abs);
}

function loadFlow(root: string, flowDir: string, runMeta: RunMeta | null): FlowLoad {
  const display = toRootRelative(root, flowDir);
  const manifestBytes = readFlowFile(flowDir, "manifest.json");
  if (typeof manifestBytes === "string") {
    return { incomplete: `${display}: ${manifestBytes === "no manifest.json" ? "no manifest.json (the flow did not finish)" : manifestBytes}` };
  }
  let manifest;
  try {
    manifest = parseManifest(manifestBytes, flowDir, display);
  } catch (e) {
    if (e instanceof UnsupportedManifestError) return { error: e.message };
    if (e instanceof MalformedManifestError) return { incomplete: e.message };
    return { incomplete: `${display}: manifest.json could not be read (${errorText(e)})` };
  }
  const commandsEntry = manifest.entries.find((e) => e.kind === "COMMAND_METADATA" && e.abs !== null && e.exists && !e.isDirectory);
  if (!commandsEntry || commandsEntry.abs === null) {
    return { incomplete: `${display}: no readable commands.json listed in manifest.json` };
  }
  const scrubber = new Scrubber();
  let parsed;
  try {
    parsed = parseCommands(JSON.parse(readFileSync(commandsEntry.abs, "utf8")), flowDir, root, scrubber);
  } catch (e) {
    const why = e instanceof InvalidCommandsError ? e.message : "is not valid JSON";
    return { incomplete: `${display}: commands.json ${why}` };
  }
  const { steps, retries, env, configName } = parsed;
  if (steps.length === 0) return { incomplete: `${display}: commands.json has no steps` };
  const unfinished = steps.find((s) => s.status === "RUNNING" || s.status === "PENDING");
  if (unfinished) return { incomplete: `${display}: step ${unfinished.seq} is still ${unfinished.status}` };

  // Manifest strings get the same secret rules as commands.json strings.
  const notes = manifest.notes.map((n) => scrubber.scrub(n));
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

  const artifacts: ArtifactRef[] = manifest.entries.map((e) => {
    if (e.abs === null) return { kind: e.kind, path: null, dropped: "unsafe-path" };
    if (scrubber.pathMayContain(e.relativePath)) return { kind: e.kind, path: null, dropped: "redacted" };
    if (!e.exists) return { kind: e.kind, path: null, dropped: "missing" };
    return { kind: e.kind, path: toRootRelative(root, e.abs) };
  });

  const fileName = env["MAESTRO_FILENAME"] ?? null;
  const startedAtMs = steps.find((s) => s.startedAtMs !== null)?.startedAtMs ?? null;
  const ends = steps.map((s) => (s.startedAtMs ?? 0) + (s.durationMs ?? 0)).filter((n) => n > 0);
  const durationMs = startedAtMs !== null && ends.length > 0 ? Math.max(...ends) - startedAtMs : null;

  return {
    flow: {
      folder: display,
      flowName: configName ?? fileName ?? basename(flowDir),
      nameSource: configName !== null ? "config" : fileName !== null ? "file-name" : "folder",
      fileName,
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

/** Identity = suite label + platform + flow name + MAESTRO_FILENAME. Same key twice in a session: ambiguous. */
function assignIdentities(flows: FlowExecution[], suiteLabel: string | null): void {
  for (const f of flows) {
    f.identity = {
      key: JSON.stringify([suiteLabel ?? "", f.platform, f.flowName, f.fileName ?? ""]),
      matchedBy: f.fileName === null ? "name" : "name+file",
      ambiguous: false,
    };
  }
  const byKey = new Map<string, FlowExecution[]>();
  for (const f of flows) byKey.set(f.identity.key, [...(byKey.get(f.identity.key) ?? []), f]);
  for (const group of byKey.values()) if (group.length > 1) for (const f of group) f.identity.ambiguous = true;
}

function startedAtLocal(id: string): string | null {
  const m = SESSION_NAME.exec(id);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : null;
}

export interface LoadOptions {
  /** Suite label for sessions whose run-meta.json has none (CLI --label). */
  label?: string;
}

export function load(roots: readonly string[], options: LoadOptions = {}): LoadResult {
  const result: LoadResult = { sessions: [], incomplete: [], duplicates: [], skipped: [], errors: [] };
  const seen = new Map<string, string>();

  roots.forEach((rootArg, rootIndex) => {
    let root: string;
    let sessionDirs: string[];
    try {
      root = realpathSync(rootArg);
      if (!statSync(root).isDirectory()) throw new Error("not a folder");
      if (looksLikeFlow(root)) {
        result.skipped.push({ root: rootIndex, folder: ".", reason: "a single flow folder; pass its session folder" });
        return;
      }
      const symlinked = (name: string): void => {
        result.skipped.push({ root: rootIndex, folder: name, reason: "symlinked folder; not followed" });
      };
      const children = childDirs(root, symlinked);
      const isSession = SESSION_NAME.test(basename(root)) || children.some((c) => looksLikeFlow(join(root, c)));
      sessionDirs = isSession ? [root] : children.map((c) => join(root, c));
    } catch (e) {
      result.errors.push(`input ${JSON.stringify(rootArg)} cannot be read: ${errorText(e)}`);
      return;
    }

    for (const sessionDir of sessionDirs) {
      const folder = toRootRelative(root, sessionDir);
      const id = basename(sessionDir);
      try {
        const notes: string[] = [];
        const flowNames = childDirs(sessionDir, (name) => notes.push(`symlinked folder ${name} not followed`));
        const flowDirs: string[] = [];
        for (const name of flowNames) {
          if (looksLikeFlow(join(sessionDir, name))) flowDirs.push(join(sessionDir, name));
          else notes.push(`folder ${name} ignored: not a flow folder`);
        }
        if (flowDirs.length === 0) {
          const files = readdirSync(sessionDir);
          let reason = "no flow folders";
          if (files.some((f) => OLD_LAYOUT.test(f))) reason = "pre-2.7.0 output layout (commands-(<flow>).json); not supported";
          else if (files.includes("maestro.log")) reason = "session log only (flows were written to --test-output-dir)";
          result.skipped.push({ root: rootIndex, folder, reason });
          continue;
        }

        // Duplicates are decided on bytes, before anything else, so a renamed
        // copy of a session (even an incomplete one) is analysed once.
        const fingerprint = createHash("sha256").update(flowDirs.map(flowFingerprint).join(",")).digest("hex");
        const first = seen.get(fingerprint);
        if (first !== undefined) {
          result.duplicates.push({ root: rootIndex, id, folder, duplicateOf: first } satisfies DuplicateSession);
          continue;
        }
        seen.set(fingerprint, `${rootIndex}:${folder}`);

        const runMeta = readRunMeta(sessionDir, notes);
        const loads = flowDirs.map((d) => loadFlow(root, d, runMeta));
        const errors = loads.flatMap((l) => (l.error ? [l.error] : []));
        const reasons = loads.flatMap((l) => (l.incomplete ? [l.incomplete] : []));
        result.errors.push(...errors);
        if (errors.length > 0 || reasons.length > 0) {
          result.incomplete.push({ root: rootIndex, id, folder, reasons: [...errors, ...reasons] } satisfies IncompleteSession);
          continue;
        }

        const flows = loads.map((l) => l.flow!);
        assignIdentities(flows, runMeta?.suiteLabel ?? options.label ?? null);
        result.sessions.push({
          root: rootIndex,
          id,
          folder,
          startedAtLocal: startedAtLocal(id),
          runMeta,
          flows,
          notes,
        } satisfies Session);
      } catch (e) {
        result.skipped.push({ root: rootIndex, folder, reason: `cannot be read: ${errorText(e)}` });
      }
    }
  });
  return result;
}

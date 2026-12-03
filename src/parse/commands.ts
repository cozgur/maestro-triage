// commands.json → steps and retry blocks.
//
// Raw command objects are read here and dropped: only the command type, a
// scrubbed target, status, timing, a scrubbed error and checked artifact paths
// reach the model. See secrets.ts for what is scrubbed.
import { isDeepStrictEqual } from "node:util";
import type { ArtifactRef, RetryAttempt, RetryBlock, Step, StepStatus } from "../model.ts";
import { resolveInside, toRootRelative } from "./paths.ts";
import { ENV_ALLOWLIST, REDACTED_INPUT, Scrubber } from "./secrets.ts";

type Json = unknown;
type Rec = Record<string, Json>;
const isRec = (v: Json): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: Json): string | null => (typeof v === "string" ? v : null);
const num = (v: Json): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

const STATUSES: ReadonlySet<string> = new Set(["COMPLETED", "FAILED", "WARNED", "SKIPPED", "PENDING", "RUNNING"]);

export class InvalidCommandsError extends Error {}

interface RawEntry {
  key: string;
  command: Rec;
  evaluated: Rec | null;
  metadata: Rec;
}

export interface ParsedCommands {
  steps: Step[];
  retries: RetryBlock[];
  /** Allowlisted env values, e.g. MAESTRO_FILENAME. */
  env: Record<string, string>;
}

function splitEntry(entry: Json, index: number): RawEntry {
  if (!isRec(entry) || !isRec(entry["command"]) || !isRec(entry["metadata"])) {
    throw new InvalidCommandsError(`entry ${index} has no command or metadata object`);
  }
  const keys = Object.keys(entry["command"]);
  const key = keys[0];
  if (keys.length !== 1 || key === undefined || !isRec(entry["command"][key])) {
    throw new InvalidCommandsError(`entry ${index}: command must have exactly one key`);
  }
  const ev = entry["metadata"]["evaluatedCommand"];
  const evaluated = isRec(ev) && isRec(ev[key]) ? (ev[key] as Rec) : null;
  return { key, command: entry["command"][key] as Rec, evaluated, metadata: entry["metadata"] };
}

/** Pass 1: collect every value that must not leak, before any string is kept. */
function collectSecrets(entries: RawEntry[], scrubber: Scrubber, env: Record<string, string>): void {
  for (const e of entries) {
    if (e.key === "defineVariablesCommand") {
      for (const side of [e.command, e.evaluated]) {
        const vars = side && isRec(side["env"]) ? side["env"] : {};
        for (const [k, v] of Object.entries(vars)) {
          if (typeof v !== "string") continue;
          if (ENV_ALLOWLIST.has(k)) {
            if (!(k in env)) env[k] = v; // the top-level (first) definition wins
          } else {
            scrubber.add(v);
          }
        }
      }
    }
    if (e.key === "inputTextCommand") {
      scrubber.add(str(e.command["text"]));
      scrubber.add(str(e.evaluated?.["text"]));
    }
  }
}

function describeSelector(sel: Json): string | null {
  if (!isRec(sel)) return null;
  const parts: string[] = [];
  const text = str(sel["textRegex"]);
  const id = str(sel["idRegex"]);
  if (text !== null) parts.push(`text=${JSON.stringify(text)}`);
  if (id !== null) parts.push(`id=${JSON.stringify(id)}`);
  const index = str(sel["index"]) ?? (num(sel["index"]) !== null ? String(sel["index"]) : null);
  if (index !== null) parts.push(`index=${index}`);
  const relations = ["below", "above", "leftOf", "rightOf", "childOf", "containsChild", "containsDescendants"].filter(
    (k) => sel[k] !== undefined && sel[k] !== null,
  );
  if (relations.length > 0) parts.push(`+${relations.join(",")}`);
  return parts.length > 0 ? parts.join(" ") : null;
}

function stripQuery(link: string): string {
  const q = link.search(/[?#]/);
  return q >= 0 ? `${link.slice(0, q)}?[redacted]` : link;
}

/** A short, non-secret description of what the step acted on. */
function targetOf(e: RawEntry): string | null {
  const c = e.evaluated ?? e.command;
  switch (e.key) {
    case "inputTextCommand":
      return REDACTED_INPUT;
    case "assertConditionCommand": {
      const cond = isRec(c["condition"]) ? c["condition"] : {};
      if (cond["visible"] !== undefined) return `visible ${describeSelector(cond["visible"]) ?? "?"}`;
      if (cond["notVisible"] !== undefined) return `notVisible ${describeSelector(cond["notVisible"]) ?? "?"}`;
      if (cond["scriptCondition"] !== undefined) return "scriptCondition";
      return null;
    }
    case "launchAppCommand":
    case "stopAppCommand":
    case "killAppCommand":
    case "clearStateCommand":
      return str(c["appId"]);
    case "openLinkCommand": {
      const link = str(c["link"]);
      return link === null ? null : stripQuery(link);
    }
    case "pressKeyCommand":
      return str(c["code"]);
    case "runFlowCommand":
      return str(c["sourceDescription"]);
    case "retryCommand":
    case "repeatCommand":
      return null;
    default:
      return describeSelector(c["selector"]);
  }
}

function statusOf(v: Json): StepStatus {
  const s = str(v);
  return s !== null && STATUSES.has(s) ? (s as StepStatus) : "UNKNOWN";
}

export function parseCommands(raw: Json, flowDir: string, root: string, scrubber: Scrubber): ParsedCommands {
  if (!Array.isArray(raw)) throw new InvalidCommandsError("commands.json is not an array");
  const entries = raw.map(splitEntry);
  const env: Record<string, string> = {};
  collectSecrets(entries, scrubber, env);

  const steps: Step[] = [];
  const lastAtDepth: number[] = [];
  for (const [i, e] of entries.entries()) {
    const m = e.metadata;
    const seq = num(m["sequenceNumber"]) ?? i;
    const depth = num(m["depth"]) ?? 0;
    const parentSeq = depth > 0 ? (lastAtDepth[depth - 1] ?? null) : null;
    lastAtDepth[depth] = seq;
    lastAtDepth.length = depth + 1;

    let error: Step["error"] = null;
    if (isRec(m["error"])) {
      error = {
        message: scrubber.scrub(str(m["error"]["message"]) ?? ""),
        debugMessage: scrubber.scrubOrNull(str(m["error"]["debugMessage"])),
      };
    }

    const artifacts: ArtifactRef[] = [];
    for (const a of Array.isArray(m["artifacts"]) ? m["artifacts"] : []) {
      if (!isRec(a)) continue;
      const kind = str(a["type"]) ?? "UNKNOWN";
      const path = str(a["path"]);
      if (path === null) continue;
      if (scrubber.contains(path)) {
        artifacts.push({ kind, path: null, dropped: "redacted" });
        continue;
      }
      const safe = resolveInside(flowDir, path);
      if (!safe.ok) artifacts.push({ kind, path: null, dropped: "unsafe-path" });
      else if (!safe.exists) artifacts.push({ kind, path: null, dropped: "missing" });
      else artifacts.push({ kind, path: toRootRelative(root, safe.abs) });
    }

    const target = targetOf(e);
    steps.push({
      seq,
      depth,
      parentSeq,
      commandType: e.key.replace(/Command$/, ""),
      target: target === null || target === REDACTED_INPUT ? target : scrubber.scrub(target),
      status: statusOf(m["status"]),
      startedAtMs: num(m["timestamp"]),
      durationMs: num(m["duration"]),
      error,
      artifacts,
    });
  }

  const retries = entries.flatMap((e, i) => (e.key === "retryCommand" ? [inferRetry(entries, steps, i)] : []));
  return { steps, retries, env };
}

/**
 * Splits the direct children of a retry step into attempts.
 *
 * Maestro records no attempt number (docs/facts.md §3a). The retry command
 * lists its children; an attempt replays that list from the start until a
 * child fails. A child list is matched by deep-equal on the unevaluated
 * command. The block is "identifiable" only if every attempt is a prefix of
 * the declared list, every non-final attempt ends with a FAILED child, and
 * the attempt count fits maxRetries + 1.
 */
function inferRetry(entries: RawEntry[], steps: Step[], index: number): RetryBlock {
  const retry = entries[index]!;
  const step = steps[index]!;
  const declared = (Array.isArray(retry.command["commands"]) ? retry.command["commands"] : []) as Json[];
  const maxRaw = retry.evaluated?.["maxRetries"] ?? retry.command["maxRetries"];
  const maxRetries = num(maxRaw) ?? (str(maxRaw) !== null && /^\d+$/.test(str(maxRaw)!) ? Number(maxRaw) : null);
  const block = (identifiable: boolean, reason: string | null, attempts: RetryAttempt[]): RetryBlock => ({
    seq: step.seq,
    status: step.status,
    maxRetries,
    identifiable,
    reason,
    attempts,
    recovered:
      identifiable &&
      step.status === "COMPLETED" &&
      attempts.length >= 2 &&
      attempts.slice(0, -1).some((a) => a.failed) &&
      !attempts[attempts.length - 1]!.failed,
  });
  if (declared.length === 0) return block(false, "retry command lists no children", []);

  // Direct children and, for "failed", every descendant until the next direct child.
  const children: { i: number; failed: boolean }[] = [];
  for (let j = index + 1; j < steps.length && steps[j]!.depth > step.depth; j++) {
    const s = steps[j]!;
    if (s.depth === step.depth + 1) children.push({ i: j, failed: s.status === "FAILED" });
    else if (s.status === "FAILED" && children.length > 0) children[children.length - 1]!.failed = true;
  }
  if (children.length === 0) return block(false, "no executed children", []);

  const attempts: RetryAttempt[] = [];
  let pos = 0; // position in the declared list
  for (const child of children) {
    const raw = { [entries[child.i]!.key]: entries[child.i]!.command };
    const startsOver = pos > 0 && isDeepStrictEqual(raw, declared[0]);
    if (pos === 0 || startsOver) {
      const prev = attempts[attempts.length - 1];
      if (prev && !prev.failed) return block(false, "an attempt restarted without a failed step", []);
      attempts.push({ number: attempts.length + 1, firstSeq: steps[child.i]!.seq, lastSeq: steps[child.i]!.seq, failed: false });
      pos = 0;
    }
    if (!isDeepStrictEqual(raw, declared[pos])) return block(false, "executed children do not follow the declared list", []);
    const current = attempts[attempts.length - 1]!;
    current.lastSeq = steps[child.i]!.seq;
    current.failed ||= child.failed;
    pos++;
  }
  for (const a of attempts.slice(0, -1)) {
    const last = steps.find((s) => s.seq === a.lastSeq);
    if (!a.failed || last?.status !== "FAILED") return block(false, "a non-final attempt did not end with a failed step", []);
  }
  if (maxRetries !== null && attempts.length > maxRetries + 1) {
    return block(false, `${attempts.length} attempts exceed maxRetries ${maxRetries}`, []);
  }
  return block(true, null, attempts);
}

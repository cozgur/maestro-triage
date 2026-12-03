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
  /** The flow's `name:` from the top-level applyConfigurationCommand, scrubbed; null when the flow has none. */
  configName: string | null;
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
    if (e.key === "runScriptCommand") {
      // runScript's own `env:` map is stored in plain text as well.
      for (const side of [e.command, e.evaluated]) {
        const vars = side && isRec(side["env"]) ? side["env"] : {};
        for (const v of Object.values(vars)) scrubber.add(v);
      }
    }
    if (e.key === "inputTextCommand") {
      scrubber.add(str(e.command["text"]));
      scrubber.add(str(e.evaluated?.["text"]));
    }
  }
}

/** Each part is scrubbed before it is quoted, so escaping cannot hide a secret. */
function describeSelector(sel: Json, scrubber: Scrubber): string | null {
  if (!isRec(sel)) return null;
  const parts: string[] = [];
  const text = str(sel["textRegex"]);
  const id = str(sel["idRegex"]);
  if (text !== null) parts.push(`text=${JSON.stringify(scrubber.scrub(text))}`);
  if (id !== null) parts.push(`id=${JSON.stringify(scrubber.scrub(id))}`);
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

/**
 * A short description of what the step acted on, every part scrubbed.
 * `c` is the evaluated command (what ran) or the unevaluated one (the
 * definition). Script steps always use the unevaluated script (`def`): their
 * evaluated form is only "true"/"false" or the script's side effect, which
 * would merge unrelated steps.
 */
function describeCommand(key: string, c: Rec, def: Rec, scrubber: Scrubber): string | null {
  const plain = (v: Json): string | null => {
    const t = str(v);
    return t === null ? null : scrubber.scrub(t);
  };
  switch (key) {
    case "inputTextCommand":
      return REDACTED_INPUT;
    case "assertConditionCommand": {
      const cond = isRec(c["condition"]) ? c["condition"] : {};
      if (cond["visible"] !== undefined) return `visible ${describeSelector(cond["visible"], scrubber) ?? "?"}`;
      if (cond["notVisible"] !== undefined) return `notVisible ${describeSelector(cond["notVisible"], scrubber) ?? "?"}`;
      if (cond["scriptCondition"] !== undefined) {
        const defCond = isRec(def["condition"]) ? def["condition"] : {};
        const script = plain(defCond["scriptCondition"]);
        return script === null ? "scriptCondition" : `scriptCondition ${script}`;
      }
      return null;
    }
    case "evalScriptCommand":
      return plain(def["scriptString"]);
    case "runScriptCommand":
      return plain(def["sourceDescription"]);
    case "launchAppCommand":
    case "stopAppCommand":
    case "killAppCommand":
    case "clearStateCommand":
      return plain(c["appId"]);
    case "openLinkCommand": {
      const link = plain(c["link"]);
      return link === null ? null : stripQuery(link);
    }
    case "pressKeyCommand":
      return plain(c["code"]);
    case "runFlowCommand":
      return plain(c["sourceDescription"]);
    case "retryCommand":
    case "repeatCommand":
      return null;
    default:
      return describeSelector(c["selector"], scrubber);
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

  const config = entries.find((e) => e.key === "applyConfigurationCommand" && (num(e.metadata["depth"]) ?? 0) === 0);
  const configRaw = config && isRec(config.command["config"]) ? str(config.command["config"]["name"]) : null;
  const configName = configRaw === null ? null : scrubber.scrub(configRaw);

  const steps: Step[] = [];
  const lastAtDepth: number[] = [];
  for (const [i, e] of entries.entries()) {
    const m = e.metadata;
    const seq = num(m["sequenceNumber"]) ?? i;
    const status = statusOf(m["status"]);
    if (status === "UNKNOWN") throw new InvalidCommandsError(`entry ${i} has an unknown status ${JSON.stringify(m["status"] ?? null)}`);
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
      if (scrubber.pathMayContain(path)) {
        artifacts.push({ kind, path: null, dropped: "redacted" });
        continue;
      }
      const safe = resolveInside(flowDir, path);
      if (!safe.ok) artifacts.push({ kind, path: null, dropped: "unsafe-path" });
      else if (!safe.exists) artifacts.push({ kind, path: null, dropped: "missing" });
      else artifacts.push({ kind, path: toRootRelative(root, safe.abs) });
    }

    steps.push({
      seq,
      depth,
      parentSeq,
      commandType: e.key.replace(/Command$/, ""),
      target: describeCommand(e.key, e.evaluated ?? e.command, e.command, scrubber),
      definitionTarget: describeCommand(e.key, e.command, e.command, scrubber),
      status,
      startedAtMs: num(m["timestamp"]),
      durationMs: num(m["duration"]),
      error,
      artifacts,
      pass: null,
    });
  }

  const retries = entries.flatMap((e, i) => (e.key === "retryCommand" ? [inferRetry(entries, steps, i)] : []));
  for (const r of retries) {
    if (!r.identifiable) continue;
    for (const a of r.attempts) {
      for (const s of steps) if (s.parentSeq === r.seq && s.seq >= a.firstSeq && s.seq <= a.lastSeq) s.pass = a.number;
    }
  }
  entries.forEach((e, i) => {
    if (e.key === "repeatCommand") assignRepeatPasses(entries, steps, i);
  });
  return { steps, retries, env, configName };
}

/**
 * Splits the direct children of a retry step into attempts.
 *
 * Maestro records no attempt number (docs/facts.md §3a). The retry command
 * lists its children; an attempt replays that list from the start until a
 * child fails. Children are matched to the declared list by deep-equal on the
 * unevaluated command. A new attempt starts only right after a FAILED direct
 * child, at the first declared child. The block is "identifiable" only if
 * every attempt follows the declared list in order, every non-final attempt
 * ends with a FAILED direct child, the final attempt either ends with a
 * FAILED child or replays the whole list, and the attempt count fits
 * maxRetries + 1. An attempt counts as failed only from its direct children's
 * status, so a nested retry that recovered does not fail the outer attempt.
 */
function inferRetry(entries: RawEntry[], steps: Step[], index: number): RetryBlock {
  const retry = entries[index]!;
  const step = steps[index]!;
  const declared = (Array.isArray(retry.command["commands"]) ? retry.command["commands"] : []) as Json[];
  const maxRaw = retry.evaluated?.["maxRetries"] ?? retry.command["maxRetries"];
  const maxStr = str(maxRaw);
  const maxRetries = num(maxRaw) ?? (maxStr !== null && /^\d+$/.test(maxStr) ? Number(maxStr) : null);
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
      attempts.slice(0, -1).every((a) => a.failed) &&
      !attempts[attempts.length - 1]!.failed,
    inferred: true,
  });
  if (declared.length === 0) return block(false, "retry command lists no children", []);

  const children: number[] = [];
  for (let j = index + 1; j < steps.length && steps[j]!.depth > step.depth; j++) {
    if (steps[j]!.depth === step.depth + 1) children.push(j);
  }
  if (children.length === 0) return block(false, "no executed children", []);

  const attempts: RetryAttempt[] = [];
  let pos = 0; // position in the declared list
  let prevFailed = false;
  for (const ci of children) {
    const raw = { [entries[ci]!.key]: entries[ci]!.command };
    const child = steps[ci]!;
    if (attempts.length === 0 || (prevFailed && isDeepStrictEqual(raw, declared[0]))) {
      attempts.push({ number: attempts.length + 1, firstSeq: child.seq, lastSeq: child.seq, failed: false });
      pos = 0;
    } else if (prevFailed) {
      return block(false, "a failed child was not followed by a restart of the declared list", []);
    }
    if (pos >= declared.length || !isDeepStrictEqual(raw, declared[pos])) {
      return block(false, "executed children do not follow the declared list", []);
    }
    const current = attempts[attempts.length - 1]!;
    current.lastSeq = child.seq;
    current.failed ||= child.status === "FAILED";
    prevFailed = child.status === "FAILED";
    pos++;
  }
  const last = attempts[attempts.length - 1]!;
  if (!last.failed && pos !== declared.length) {
    return block(false, "the last attempt did not replay the whole declared list", []);
  }
  if (maxRetries !== null && attempts.length > maxRetries + 1) {
    return block(false, `${attempts.length} attempts exceed maxRetries ${maxRetries}`, []);
  }
  return block(true, null, attempts);
}

/**
 * Iterations of a repeat: its direct children replay the declared command
 * list in order, so child k belongs to iteration floor(k / list length) + 1.
 * If the children do not follow the list, no pass is assigned.
 */
function assignRepeatPasses(entries: RawEntry[], steps: Step[], index: number): void {
  const step = steps[index]!;
  const declared = (Array.isArray(entries[index]!.command["commands"]) ? entries[index]!.command["commands"] : []) as Json[];
  if (declared.length === 0) return;
  const children: number[] = [];
  for (let j = index + 1; j < steps.length && steps[j]!.depth > step.depth; j++) {
    if (steps[j]!.depth === step.depth + 1) children.push(j);
  }
  const follows = children.every((ci, k) => isDeepStrictEqual({ [entries[ci]!.key]: entries[ci]!.command }, declared[k % declared.length]));
  if (!follows) return;
  children.forEach((ci, k) => {
    steps[ci]!.pass = Math.floor(k / declared.length) + 1;
  });
}

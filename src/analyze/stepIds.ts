// Step identity: command type + normalized definition target + occurrence
// index, nested under the parent step's identity. Built from the unevaluated
// command (Step.definitionTarget), so it is stable across runs of the same
// flow definition. Iterations of a repeat and attempts of a retry fold onto
// the same identities: occurrence counting restarts for each pass.
import type { FlowExecution, Step } from "../model.ts";
import { normalizeTarget } from "./normalize.ts";

/** seq → step identity. */
export function stepIdentities(flow: FlowExecution): Map<number, string> {
  const ids = new Map<number, string>();
  const bySeq = new Map(flow.steps.map((s) => [s.seq, s]));
  // Per parent: occurrence counters for the current pass, the current pass and the first child key.
  const counters = new Map<number | null, Map<string, number>>();
  const currentPass = new Map<number | null, number | null>();
  const firstKey = new Map<number | null, string>();

  for (const s of flow.steps) {
    const key = `${s.commandType}:${normalizeTarget(s.commandType, s.definitionTarget)}`;
    const parent = s.parentSeq;
    const parentStep = parent === null ? undefined : bySeq.get(parent);
    const folding = parentStep?.commandType === "retry" || parentStep?.commandType === "repeat";
    let counter = counters.get(parent);
    if (counter === undefined) {
      counter = new Map();
      counters.set(parent, counter);
      firstKey.set(parent, key);
      currentPass.set(parent, s.pass);
    } else if (folding) {
      // A new attempt or iteration: known from the declared list (Step.pass), else the first child's key comes back.
      const newPass = s.pass !== null ? s.pass !== currentPass.get(parent) : key === firstKey.get(parent);
      if (newPass) counter.clear();
      currentPass.set(parent, s.pass);
    }
    const n = (counter.get(key) ?? 0) + 1;
    counter.set(key, n);
    const prefix = parent === null ? "" : `${ids.get(parent) ?? "?"}/`;
    ids.set(s.seq, `${prefix}${key}#${n}`);
  }
  return ids;
}

/**
 * The step that caused a failed execution: within the subtree of the first
 * FAILED depth-0 step, the last FAILED entry (composites come before their
 * children in commands.json, so this is the innermost, latest failure). The
 * first, not the last, top-level failure: `onFlowComplete` hook steps are
 * recorded at depth 0 after the failing step (docs/facts.md §3b) and may fail
 * too, but they are not the cause.
 */
export function failureLeaf(flow: FlowExecution): Step | null {
  const steps = flow.steps;
  const top = steps.findIndex((s) => s.depth === 0 && s.status === "FAILED");
  if (top < 0) return null;
  let leaf = steps[top]!;
  for (let j = top + 1; j < steps.length && steps[j]!.depth > steps[top]!.depth; j++) {
    if (steps[j]!.status === "FAILED") leaf = steps[j]!;
  }
  return leaf;
}

/**
 * The part of the flow definition an execution shows: its top-level YAML
 * steps, cut after the first FAILED one when it failed (steps recorded after
 * it, such as onFlowComplete hooks, are not part of the definition prefix).
 */
export function definitionPrefix(flow: FlowExecution): Step[] {
  const top = flow.steps.filter(isYamlTopLevel);
  const failedAt = top.findIndex((s) => s.status === "FAILED");
  return failedAt < 0 ? top : top.slice(0, failedAt + 1);
}

/** Top-level YAML steps: depth 0 without Maestro's own defineVariables/applyConfiguration. */
export function isYamlTopLevel(s: Step): boolean {
  return s.depth === 0 && s.commandType !== "defineVariables" && s.commandType !== "applyConfiguration";
}

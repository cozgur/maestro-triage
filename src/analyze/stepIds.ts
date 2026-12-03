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
  // Per parent: occurrence counters for the current pass, and the first child key.
  const counters = new Map<number | null, Map<string, number>>();
  const firstKey = new Map<number | null, string>();
  // Identifiable retries know where each attempt starts.
  const attemptStarts = new Map(
    flow.retries.filter((r) => r.identifiable).map((r) => [r.seq, new Set(r.attempts.map((a) => a.firstSeq))] as const),
  );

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
    } else if (folding) {
      // A new attempt (known for identifiable retries) or a new pass (the first child's key comes back).
      const starts = parent === null ? undefined : attemptStarts.get(parent);
      const newPass = starts !== undefined ? starts.has(s.seq) : key === firstKey.get(parent);
      if (newPass) counter.clear();
    }
    const n = (counter.get(key) ?? 0) + 1;
    counter.set(key, n);
    const prefix = parent === null ? "" : `${ids.get(parent) ?? "?"}/`;
    ids.set(s.seq, `${prefix}${key}#${n}`);
  }
  return ids;
}

/**
 * The step that caused a failed execution: within the subtree of the last
 * FAILED depth-0 step, the last FAILED entry (composites come before their
 * children in commands.json, so this is the innermost, latest failure).
 */
export function failureLeaf(flow: FlowExecution): Step | null {
  const steps = flow.steps;
  let top = -1;
  steps.forEach((s, i) => {
    if (s.depth === 0 && s.status === "FAILED") top = i;
  });
  if (top < 0) return null;
  let leaf = steps[top]!;
  for (let j = top + 1; j < steps.length && steps[j]!.depth > steps[top]!.depth; j++) {
    if (steps[j]!.status === "FAILED") leaf = steps[j]!;
  }
  return leaf;
}

/** Top-level YAML steps: depth 0 without Maestro's own defineVariables/applyConfiguration. */
export function isYamlTopLevel(s: Step): boolean {
  return s.depth === 0 && s.commandType !== "defineVariables" && s.commandType !== "applyConfiguration";
}

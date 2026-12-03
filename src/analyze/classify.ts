// Failure classes. Each class needs stated evidence; otherwise "unknown".
// Message prefixes are Maestro's own wording at cli-2.13.0 (links below).
import type { FlowExecution, Step } from "../model.ts";

export type FailureClass =
  | "app-crash"
  | "anr"
  | "element-not-found"
  | "assertion-failed"
  | "timeout"
  | "driver-or-infrastructure"
  | "unknown";

export interface Classification {
  class: FailureClass;
  /** Human-readable rule that matched, with its source. */
  evidence: string;
}

const SRC = "https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0";

const MESSAGE_RULES: readonly { test: RegExp; class: FailureClass; evidence: string }[] = [
  {
    test: /^Element not found: /,
    class: "element-not-found",
    evidence: `message starts with "Element not found: " (${SRC}/maestro-orchestra/src/main/java/maestro/orchestra/Orchestra.kt#L1538)`,
  },
  {
    test: /^Assertion is false: /,
    class: "assertion-failed",
    evidence: `message starts with "Assertion is false: " (${SRC}/maestro-orchestra/src/main/java/maestro/orchestra/Orchestra.kt#L572)`,
  },
  {
    test: /^Maestro driver timed out /,
    class: "timeout",
    evidence: `message starts with "Maestro driver timed out " (${SRC}/maestro-client/src/main/java/maestro/drivers/IOSDriver.kt#L682)`,
  },
  {
    test: /^(Unable to open \S+: |Package \S+ is not installed$|App \S+ is not installed$)/,
    class: "driver-or-infrastructure",
    evidence: `message is an app launch failure ("Unable to open …", "… is not installed") (${SRC}/maestro-client/src/main/java/maestro/Errors.kt#L24)`,
  },
];

export function classify(flow: FlowExecution, leaf: Step): Classification {
  // Artifacts first: a crash or ANR report explains the failure better than the step's message.
  const has = (kind: string): boolean => flow.artifacts.some((a) => a.kind === kind && a.path !== null);
  if (has("CRASH_REPORT")) return { class: "app-crash", evidence: "the flow has a CRASH_REPORT artifact" };
  if (has("ANR_REPORT")) return { class: "anr", evidence: "the flow has an ANR_REPORT artifact" };
  const message = leaf.error?.message ?? "";
  for (const r of MESSAGE_RULES) if (r.test.test(message)) return { class: r.class, evidence: r.evidence };
  return { class: "unknown", evidence: "no rule matched the failing step's message or the flow's artifacts" };
}

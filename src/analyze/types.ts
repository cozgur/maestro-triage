// Analysis output. Terms (docs/brief.md, docs/analysis.md):
//   recovered on retry - an execution passed after a retry block recovered (inferred)
//   flaky flow         - both outcomes within one comparable group (same build,
//                        platform and device configuration, from run-meta.json)
//   mixed outcomes     - both outcomes, but no comparable group shows both
//                        (no build info, or the outcome follows the build)
//   consistent         - one outcome in every execution
import type { Platform } from "../model.ts";
import type { FailureClass } from "./classify.ts";

export type Health = "consistent" | "flaky" | "mixed-outcomes";
export type SignatureStatus = "new" | "recurring" | "resurfaced" | "inactive";

export interface AnalysedSession {
  /** 1-based position in time order. */
  index: number;
  root: number;
  id: string;
  folder: string;
  startedAtLocal: string | null;
  buildId: string | null;
}

export interface Evidence {
  session: number;
  /** Root-relative flow folder. */
  folder: string;
  /** Maestro sequenceNumber of the step. */
  seq: number;
  screenshot: string | null;
  hierarchy: string | null;
}

export interface ExecutionSummary {
  session: number;
  folder: string;
  outcome: "passed" | "failed";
  recoveredOnRetry: boolean;
  warnedSteps: number;
  /** Signature id of the failure, when failed. */
  signature: string | null;
  /** Step identity of the failing step, when failed. */
  failingStep: string | null;
  /** Failure class of this execution, when failed, with the rule that matched. */
  failureClass: FailureClass | null;
  classEvidence: string | null;
}

export interface Hotspot {
  step: string;
  /** Executions in which the step ran (not SKIPPED). */
  reached: number;
  /** Executions that failed at this step. */
  failed: number;
  /** failed / reached. */
  rate: number;
}

export interface DefinitionChange {
  /** Session index where the new definition was first seen. */
  session: number;
  previousSession: number;
  added: string[];
  removed: string[];
}

export interface FlowHealth {
  key: string;
  flowName: string;
  fileName: string | null;
  platform: Platform;
  suiteLabel: string | null;
  /** Always shown with aggregated results: identities are matched by name (and file name), not by path. */
  matchedBy: "name+file" | "name";
  health: Health;
  /** Why this label: which group showed both outcomes, or why none could. */
  healthEvidence: string;
  executions: ExecutionSummary[];
  passed: number;
  failed: number;
  recoveredOnRetry: number;
  hotspots: Hotspot[];
  definitionChanges: DefinitionChange[];
}

export interface Signature {
  id: string;
  commandType: string;
  /** Normalized target and message (the signature key). */
  target: string;
  message: string;
  /**
   * Failure classes of the executions in this signature, most frequent first.
   * Classes are decided per execution (a crash report belongs to one run), so
   * one signature can hold more than one class.
   */
  classes: { class: FailureClass; count: number; evidence: string }[];
  count: number;
  /** count / all failures in the analysed executions. */
  shareOfFailures: number;
  flows: string[];
  /** Session indexes with this signature. */
  sessions: number[];
  status: SignatureStatus;
  /** Sessions (in which an affected flow ran) without this signature before its latest appearance. */
  absentBeforeLatest: number;
  /** Sessions (in which an affected flow ran) after its latest appearance, to the end of the range. */
  absentSinceLatest: number;
  firstSeen: number;
  lastSeen: number;
  evidence: Evidence[];
}

export interface Warning {
  flow: string;
  session: number;
  folder: string;
  seq: number;
  commandType: string;
  target: string | null;
  message: string | null;
}

export interface AmbiguousExecution {
  key: string;
  session: number;
  folder: string;
  outcome: "passed" | "failed";
}

export interface Analysis {
  sessions: AnalysedSession[];
  flows: FlowHealth[];
  signatures: Signature[];
  /** WARNED steps: their own category, never failures, never in signatures. */
  warnings: Warning[];
  /** Not aggregated into history (docs/model.md, Identity). */
  ambiguous: AmbiguousExecution[];
  totals: { executions: number; passed: number; failed: number; recoveredOnRetry: number; warnedSteps: number };
  options: AnalysisOptions;
}

export interface AnalysisOptions {
  /**
   * Signature status window W (docs/analysis.md): counted in sessions in
   * which an affected flow ran, relative to the end of the analysed range.
   */
  statusWindowSessions: number;
}

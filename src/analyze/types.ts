// Analysis output. Terms (docs/brief.md, docs/analysis.md):
//   recovered on retry - an execution passed after a retry block recovered (inferred)
//   flaky flow         - both outcomes within one comparable group (same build,
//                        platform and device configuration, from run-meta.json)
//   changed with build - one outcome within each build, different between
//                        builds (every run has a build id)
//   mixed outcomes     - both outcomes, but no build info to tell more
//   passing / failing  - the same outcome in every execution
import type { Platform } from "../model.ts";
import type { FailureClass } from "./classify.ts";

export type Health = "passing" | "failing" | "flaky" | "changed-with-build" | "mixed-outcomes";
export type SignatureStatus = "new" | "recurring" | "resurfaced" | "inactive" | "since-first-run";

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
  /** Failure class of this execution, when failed; the rule is in Analysis.classRules. */
  failureClass: FailureClass | null;
}

export interface Hotspot {
  /** Step identity (stable across runs; built from the flow definition). */
  step: string;
  commandType: string;
  /** The step's target as written in the flow (may be a ${...} expression). */
  definitionTarget: string;
  /** Targets the failing executions actually acted on (evaluated), distinct, in order of first failure. */
  failedTargets: string[];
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

export interface FlowIdentityFields {
  suiteLabel: string | null;
  platform: Platform;
  flowName: string;
  fileName: string | null;
}

export interface FlowHealth {
  /** Short stable id of the identity (hash of the identity fields). */
  id: string;
  identity: FlowIdentityFields;
  /** For "changed-with-build": the build since which the latest outcome holds, and that outcome. */
  changedWithBuild: { since: string; outcome: "passed" | "failed" } | null;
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
  classes: { class: FailureClass; count: number }[];
  count: number;
  /** count / all failures in the analysed executions. */
  shareOfFailures: number;
  /** Flow ids (FlowHealth.id). */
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
  /** Flow id (FlowHealth.id). */
  flow: string;
  session: number;
  folder: string;
  seq: number;
  commandType: string;
  target: string | null;
  message: string | null;
}

export interface AmbiguousExecution {
  id: string;
  identity: FlowIdentityFields;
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
  /** The rule behind each failure class that occurs (docs/analysis.md). */
  classRules: Partial<Record<FailureClass, string>>;
  options: AnalysisOptions;
}

export interface AnalysisOptions {
  /**
   * Signature status window W (docs/analysis.md): counted in sessions in
   * which an affected flow ran, relative to the end of the analysed range.
   */
  statusWindowSessions: number;
}

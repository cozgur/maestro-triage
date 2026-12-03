// Run model: session → flow execution → (retry attempts) → step.
//
// Everything here is derived from Maestro's artifact bundle (manifest.json,
// commands.json) plus the optional run-meta.json. Raw command objects and env
// values never enter the model (see src/parse/secrets.ts). Paths are relative
// to the input root they were found under, with "/" separators.

export type Platform = "android" | "ios" | "unknown";

export type StepStatus = "COMPLETED" | "FAILED" | "WARNED" | "SKIPPED" | "PENDING" | "RUNNING" | "UNKNOWN";

export interface ArtifactRef {
  /** Manifest kind or commands.json artifact type, e.g. SCREENSHOT. Kept as an open string. */
  kind: string;
  /** Root-relative path, or null when it was redacted or rejected. */
  path: string | null;
  /** Why path is null. */
  dropped?: "redacted" | "unsafe-path" | "missing";
}

export interface StepError {
  message: string;
  debugMessage: string | null;
}

export interface Step {
  /** Maestro's sequenceNumber (0-based; artifact files use seq + 1). */
  seq: number;
  /** 0 at the flow top, +1 per runFlow/repeat/retry. */
  depth: number;
  /** seq of the enclosing composite step, null at depth 0. */
  parentSeq: number | null;
  /** commands.json key without the "Command" suffix, e.g. tapOnElement, assertCondition, retry. */
  commandType: string;
  /** What the step acted on as it ran (evaluated command), scrubbed; null when there is none. */
  target: string | null;
  /**
   * The same from the unevaluated command, i.e. the flow definition (e.g. a
   * `${...}` expression instead of its value), scrubbed. Stable across runs.
   */
  definitionTarget: string | null;
  status: StepStatus;
  startedAtMs: number | null;
  durationMs: number | null;
  error: StepError | null;
  artifacts: ArtifactRef[];
  /**
   * For a direct child of a retry or repeat step: the 1-based attempt or
   * iteration it ran in, when that can be told from the declared command
   * list (identifiable retry; repeat children that follow the list in
   * order). Null otherwise.
   */
  pass: number | null;
}

export interface RetryAttempt {
  /** 1-based. */
  number: number;
  firstSeq: number;
  lastSeq: number;
  /** True when a step inside this attempt FAILED. */
  failed: boolean;
}

export interface RetryBlock {
  /** seq of the retry step. */
  seq: number;
  status: StepStatus;
  maxRetries: number | null;
  /** False when attempts could not be told apart from command order; then attempts is empty. */
  identifiable: boolean;
  /** Why the block is not identifiable. */
  reason: string | null;
  attempts: RetryAttempt[];
  /** Every earlier attempt failed and the final attempt passed. Inferred from command order. */
  recovered: boolean;
  /** Always true: attempts are inferred, Maestro records none. */
  inferred: true;
}

export interface FlowIdentity {
  /** Stable key used to match executions across sessions. */
  key: string;
  /** What the match is based on; shown to users ("matched by name and file name"). */
  matchedBy: "name+file" | "name";
  /** Another flow in the same session has the same name and file name. Never aggregate into history. */
  ambiguous: boolean;
}

export interface FlowExecution {
  /** Root-relative flow folder. */
  folder: string;
  flowName: string;
  /**
   * Where flowName came from: the flow's `name:` (applyConfigurationCommand),
   * else MAESTRO_FILENAME (Maestro's own fallback), else the folder name.
   */
  nameSource: "config" | "file-name" | "folder";
  /** MAESTRO_FILENAME: the flow file's base name without extension. */
  fileName: string | null;
  platform: Platform;
  platformSource: "device-log" | "run-meta" | "none";
  identity: FlowIdentity;
  outcome: "passed" | "failed";
  /** Some retry block recovered (inferred from command order). */
  recoveredOnRetry: boolean;
  warnedSteps: number;
  startedAtMs: number | null;
  durationMs: number | null;
  steps: Step[];
  retries: RetryBlock[];
  /** Manifest entries that passed the path check. */
  artifacts: ArtifactRef[];
  /** Tolerated oddities: size mismatches, unknown kinds, missing files. */
  notes: string[];
}

export interface RunMeta {
  commit: string | null;
  branch: string | null;
  buildId: string | null;
  suiteLabel: string | null;
  platform: Platform | null;
  deviceModel: string | null;
  osVersion: string | null;
}

export interface Session {
  /** Index of the input root this session was read from. */
  root: number;
  /** Session folder name, e.g. 2026-12-03_011400. */
  id: string;
  /** Root-relative session folder ("." when the root is the session itself). */
  folder: string;
  /** From the folder name; host local time, no time zone. */
  startedAtLocal: string | null;
  runMeta: RunMeta | null;
  flows: FlowExecution[];
  notes: string[];
}

export interface IncompleteSession {
  root: number;
  id: string;
  folder: string;
  reasons: string[];
}

export interface DuplicateSession {
  root: number;
  id: string;
  folder: string;
  /** "<root>:<folder>" of the copy that was analysed. */
  duplicateOf: string;
}

export interface SkippedFolder {
  root: number;
  folder: string;
  reason: string;
}

export interface LoadResult {
  sessions: Session[];
  /** Not counted as pass or fail. */
  incomplete: IncompleteSession[];
  /** Analysed once; these copies were skipped. */
  duplicates: DuplicateSession[];
  /** Folders that are not sessions (e.g. log-only session folders, old layouts). */
  skipped: SkippedFolder[];
  /** Hard errors such as an unsupported manifest schema. A CLI should exit non-zero. */
  errors: string[];
}

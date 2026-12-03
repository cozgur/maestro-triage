// Report view model shared by the terminal and HTML outputs. All wording
// rules live here (docs/brief.md): "N failures share this signature",
// "these signatures account for X% of failures", "matched by name and file
// name", and the terms recovered on retry / flaky flow / changed with build /
// mixed outcomes.
import type { Analysis, FlowHealth, LoadResult, Platform, Signature } from "../index.ts";

/** Sessions shown in the HTML grids (flow stability, signature presence). */
export const GRID_SESSIONS = 20;
/** Runs shown per flow in the terminal strip. */
export const TERMINAL_STRIP = 10;
/** Maestro deletes output folders older than this (docs/facts.md §6.3). */
export const MAESTRO_RETENTION_DAYS = 14;

export interface ReportOptions {
  screenshots: boolean;
  logs: boolean;
}

export type RunCell = "passed" | "failed" | "recovered" | "not-run";
export type PresenceCell = "seen" | "absent" | "not-run";

export interface GridSession {
  index: number;
  id: string;
  label: string;
  buildId: string | null;
  /** buildId shortened for display (full value in a title attribute). */
  buildShort: string | null;
  /** A different build id than the previous session in the grid. */
  buildBoundary: boolean;
}

export interface EvidenceView {
  rank: number;
  signatureId: string;
  command: string;
  target: string;
  /** Index of the input root the paths below are relative to. */
  root: number;
  session: string;
  flowFolder: string;
  step: number;
  screenshot: string | null;
  hierarchy: string | null;
  logs: string[];
}

export interface SignatureView {
  id: string;
  rank: number;
  command: string;
  target: string;
  /** Null when the message says nothing beyond command and target. */
  message: string | null;
  classes: { class: string; count: number }[];
  count: number;
  sharePercent: number;
  countText: string;
  status: Signature["status"];
  /** Short tag: "new", "recurring", "resurfaced", "inactive", "since first run". */
  statusLabel: string;
  statusTitle: string;
  active: boolean;
  flows: string[];
  platforms: Platform[];
  sessions: number[];
  presence: PresenceCell[];
  evidence: EvidenceView;
}

export interface FlowView {
  id: string;
  name: string;
  /** Name for display: adds the file name when another flow shares the name. */
  displayName: string;
  fileName: string | null;
  platform: Platform;
  suiteLabel: string | null;
  health: FlowHealth["health"];
  allPassed: boolean;
  /** red: failing now (failed every run, failing since a build); amber: flaky or mixed; none otherwise. */
  tone: "red" | "amber" | "none";
  /** Attention order: 0 failing since a build … 6 passed every run. */
  rank: number;
  /** Short label: "flaky", "failing since build-b", "mixed outcomes", "failed every run", "passed every run". */
  label: string;
  /** Why the label: the rule's evidence (full text). */
  detail: string;
  /** The same in a few words, for compact layouts; null when the label says it all. */
  detailShort: string | null;
  runs: number;
  failed: number;
  recovered: number;
  /** One cell per grid session. */
  cells: RunCell[];
  /** Last runs of this flow, oldest first (terminal). */
  recent: Exclude<RunCell, "not-run">[];
  definitionChanges: string[];
  warnings: number;
}

export interface HotspotView {
  flow: string;
  platform: Platform;
  command: string;
  /** What the failing runs acted on (resolved), as in the signatures. */
  target: string;
  /** The step as written in the flow, for the title attribute. */
  definition: string;
  failed: number;
  reached: number;
  ratePercent: number;
}

export interface ReportView {
  tool: { name: string; version: string };
  inputs: string[];
  platformFilter: Platform | null;
  platforms: Platform[];
  range: {
    from: string | null;
    to: string | null;
    /** "2026-12-03 08:35 → 09:06" (same day) or "… → 2026-12-05 10:00"; null without sessions. */
    text: string | null;
    sessions: number;
    runs: number;
    /** Set when older sessions may have been deleted by Maestro. */
    retentionWarning: string | null;
  };
  lead: string | null;
  tiles: { label: string; value: string; tone: "red" | "amber" | "none" }[];
  minor: string | null;
  grid: GridSession[];
  signatures: SignatureView[];
  flows: FlowView[];
  hotspots: HotspotView[];
  evidence: EvidenceView[];
  ambiguous: { flow: string; session: number; folder: string; outcome: string }[];
  /** Things that affect what was analysed: errors, incomplete sessions, skipped folders, rejected paths. */
  notices: string[];
  /** Tolerated oddities that do not change any result (size mismatches, unknown manifest kinds). */
  details: string[];
  terms: { term: string; meaning: string }[];
}

const pct = (x: number): number => Math.round(x * 1000) / 10;
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export const STATUS_TITLE: Record<Signature["status"], string> = {
  new: "first seen within the last 3 sessions in which its flows ran",
  recurring: "seen in two or more sessions, last seen within the last 3",
  resurfaced: "back within the last 3 sessions after at least 3 without it",
  inactive: "not seen in the last 3 sessions in which its flows ran",
  "since-first-run": "there since the first session; 3 sessions or fewer are too little history to tell new from recurring",
};

export const TERMS = [
  { term: "signature", meaning: "failing command + target + normalized message. A shared signature is not a shared root cause." },
  { term: "new / recurring / resurfaced / inactive", meaning: "signature status over the last 3 sessions in which its flows ran." },
  { term: "since first run", meaning: "the flows ran in 3 sessions or fewer and the signature is there since the first: too little history to say more." },
  { term: "recovered on retry", meaning: "the run passed after a retry block recovered; inferred from command order." },
  { term: "flaky flow", meaning: "both outcomes on the same build, platform and device (needs run-meta.json)." },
  { term: "changed with build", meaning: "one outcome within each build, a different one after a build change; named by the build since which it holds." },
  { term: "mixed outcomes", meaning: "both outcomes, but runs without a build id, so nothing more can be said." },
  { term: "matched by name and file name", meaning: "runs are grouped across sessions by flow name and file name, not by path." },
];

/**
 * Artifact-derived text is shown, never interpreted: control characters (ESC,
 * C0/C1) and bidi overrides/isolates (U+202A-202E, U+2066-2069, U+200E/200F)
 * become "?" so they cannot drive a terminal or reorder the report's text.
 */
export function cleanText(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "?");
}

/** Applies cleanText to every string in a view (keys are ours). */
function cleanDeep<T>(value: T): T {
  if (typeof value === "string") return cleanText(value) as T;
  if (Array.isArray(value)) return value.map(cleanDeep) as T;
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cleanDeep(v)])) as T;
  }
  return value;
}

/** Notes that change no result: shown with --verbose and in a collapsed HTML list only. */
function isDetail(note: string): boolean {
  return /: size mismatch for |: unknown manifest kind /.test(note);
}

const BUILD_CHARS = 12;
/** Long build ids are cut with an ellipsis; callers keep the full id in a title. */
export function shortBuild(id: string): string {
  return id.length > BUILD_CHARS ? `${id.slice(0, BUILD_CHARS - 1)}…` : id;
}

/** "2026-12-03T08:42:06" → "2026-12-03 08:42". */
function short(local: string | null): string | null {
  return local === null ? null : `${local.slice(0, 10)} ${local.slice(11, 16)}`;
}

function rangeText(from: string | null, to: string | null): string | null {
  if (from === null || to === null) return null;
  if (from === to) return from;
  return `${from} → ${to.slice(0, 10) === from.slice(0, 10) ? to.slice(11) : to}`;
}

/** True when the message only restates command and target (Maestro's standard wording). */
export function messageIsRedundant(target: string, message: string): boolean {
  if (!/^(Element not found: |Assertion is false: )/.test(message)) return false;
  const values: string[] = [];
  for (const m of target.matchAll(/(?:text|id)="((?:[^"\\]|\\.)*)"/g)) {
    try {
      values.push(JSON.parse(`"${m[1]}"`) as string);
    } catch {
      return false;
    }
  }
  return values.length > 0 && values.every((v) => message.includes(v));
}

function flowDetailShort(f: FlowHealth): string | null {
  if (f.health === "flaky") {
    const m = /^both outcomes on build (\S+) \([^)]*\): (.*)$/.exec(f.healthEvidence);
    return m ? `on ${shortBuild(m[1]!)}: ${m[2]}` : null;
  }
  if (f.health === "changed-with-build") {
    return f.healthEvidence.replace(/^\w+ since build \S+: /, "").replace(/(^|, )(\S+) (passed|failed)/g, (_m, sep: string, id: string, o: string) => `${sep}${shortBuild(id)} ${o}`);
  }
  if (f.health === "mixed-outcomes") return "runs without a build id";
  return null;
}

function flowLabel(f: FlowHealth): string {
  if (f.health === "flaky") return "flaky";
  if (f.health === "changed-with-build" && f.changedWithBuild) {
    return `${f.changedWithBuild.outcome === "failed" ? "failing" : "passing"} since ${shortBuild(f.changedWithBuild.since)}`;
  }
  if (f.health === "mixed-outcomes") return "mixed outcomes";
  if (f.health === "passing") return f.recoveredOnRetry > 0 ? "passes with retries" : "passed every run";
  return "failed every run";
}

/**
 * What needs attention first: failing since a build, failed every run, flaky,
 * mixed outcomes, passing since a build, passes only with retries, passed
 * every run.
 */
function attention(f: FlowHealth): { rank: number; tone: FlowView["tone"] } {
  if (f.health === "changed-with-build") {
    return f.changedWithBuild?.outcome === "failed" ? { rank: 0, tone: "red" } : { rank: 4, tone: "none" };
  }
  if (f.health === "failing") return { rank: 1, tone: "red" };
  if (f.health === "flaky") return { rank: 2, tone: "amber" };
  if (f.health === "mixed-outcomes") return { rank: 3, tone: "amber" };
  return f.recoveredOnRetry > 0 ? { rank: 5, tone: "none" } : { rank: 6, tone: "none" };
}

export function buildView(
  load: LoadResult,
  analysis: Analysis,
  meta: { version: string; inputs: string[]; platformFilter: Platform | null; defaultFolder: boolean },
  options: ReportOptions,
): ReportView {
  const sessionById = new Map(analysis.sessions.map((s) => [s.index, s]));
  const flowByFolder = new Map<string, LoadResult["sessions"][number]["flows"][number]>(
    load.sessions.flatMap((s) => s.flows.map((f) => [`${s.root}:${f.folder}`, f] as const)),
  );
  const flowsById = new Map(analysis.flows.map((f) => [f.id, f]));

  // Grid: the last GRID_SESSIONS sessions, with build boundaries.
  const gridSessions = analysis.sessions.slice(-GRID_SESSIONS);
  const grid: GridSession[] = gridSessions.map((s, i) => ({
    index: s.index,
    id: s.id,
    label: short(s.startedAtLocal) ?? s.id,
    buildId: s.buildId,
    buildShort: s.buildId === null ? null : shortBuild(s.buildId),
    buildBoundary: i > 0 && s.buildId !== null && gridSessions[i - 1]!.buildId !== null && s.buildId !== gridSessions[i - 1]!.buildId,
  }));
  const ranIn = (flowIds: string[]): Set<number> =>
    new Set(analysis.flows.filter((f) => flowIds.includes(f.id)).flatMap((f) => f.executions.map((e) => e.session)));

  const ordered = [...analysis.signatures].sort(
    (a, b) => Number(a.status === "inactive") - Number(b.status === "inactive") || b.count - a.count || (a.id < b.id ? -1 : 1),
  );
  const signatures: SignatureView[] = ordered.map((s, i) => {
    const latest = s.evidence[s.evidence.length - 1]!;
    const root = sessionById.get(latest.session)?.root ?? 0;
    const flow = flowByFolder.get(`${root}:${latest.folder}`);
    const logs = options.logs
      ? (flow?.artifacts ?? []).filter((a) => (a.kind === "MAESTRO_LOG" || a.kind === "DEVICE_LOG") && a.path !== null).map((a) => a.path!)
      : [];
    const ran = ranIn(s.flows);
    const rank = i + 1;
    return {
      id: s.id,
      rank,
      command: s.commandType,
      target: s.target,
      message: messageIsRedundant(s.target, s.message) ? null : s.message,
      classes: s.classes,
      count: s.count,
      sharePercent: pct(s.shareOfFailures),
      countText: s.count === 1 ? "1 failure has this signature" : `${s.count} failures share this signature`,
      status: s.status,
      statusLabel: s.status.replace(/-/g, " "),
      statusTitle: STATUS_TITLE[s.status],
      active: s.status !== "inactive",
      flows: s.flows.map((id) => flowsById.get(id)?.identity.flowName ?? id),
      platforms: [...new Set(s.flows.map((id) => flowsById.get(id)?.identity.platform ?? "unknown"))].sort() as Platform[],
      sessions: s.sessions,
      presence: grid.map((g) => (s.sessions.includes(g.index) ? "seen" : ran.has(g.index) ? "absent" : "not-run")),
      evidence: {
        rank,
        signatureId: s.id,
        command: s.commandType,
        target: s.target,
        root,
        session: sessionById.get(latest.session)?.id ?? String(latest.session),
        flowFolder: latest.folder,
        step: latest.seq + 1,
        screenshot: options.screenshots ? latest.screenshot : null,
        hierarchy: latest.hierarchy,
        logs,
      },
    };
  });

  const nameCount = new Map<string, number>();
  // The file name is shown only when another flow on the same platform shares the name.
  const nameKey = (f: FlowHealth): string => `${f.identity.platform}\u0000${f.identity.flowName}`;
  for (const f of analysis.flows) nameCount.set(nameKey(f), (nameCount.get(nameKey(f)) ?? 0) + 1);
  const flows: FlowView[] = analysis.flows.map((f) => {
    const bySession = new Map(f.executions.map((e) => [e.session, e]));
    const cell = (e: { outcome: string; recoveredOnRetry: boolean }): Exclude<RunCell, "not-run"> =>
      e.outcome === "failed" ? "failed" : e.recoveredOnRetry ? "recovered" : "passed";
    return {
      id: f.id,
      name: f.identity.flowName,
      displayName:
        (nameCount.get(nameKey(f)) ?? 0) > 1 && f.identity.fileName
          ? `${f.identity.flowName} (${f.identity.fileName}.yaml)`
          : f.identity.flowName,
      fileName: f.identity.fileName,
      platform: f.identity.platform,
      suiteLabel: f.identity.suiteLabel,
      health: f.health,
      allPassed: f.failed === 0,
      ...attention(f),
      label: flowLabel(f),
      detail: f.healthEvidence,
      detailShort: flowDetailShort(f),
      runs: f.executions.length,
      failed: f.failed,
      recovered: f.recoveredOnRetry,
      cells: grid.map((g) => {
        const e = bySession.get(g.index);
        return e ? cell(e) : "not-run";
      }),
      recent: f.executions.slice(-TERMINAL_STRIP).map(cell),
      definitionChanges: f.definitionChanges.map(
        (c) => `definition changed at session ${c.session}: ${plural(c.added.length, "step")} added, ${c.removed.length} removed`,
      ),
      warnings: analysis.warnings.filter((w) => w.flow === f.id).length,
    };
  });
  flows.sort(
    (a, b) =>
      a.rank - b.rank ||
      b.failed - a.failed ||
      (a.displayName < b.displayName ? -1 : a.displayName > b.displayName ? 1 : 0),
  );

  const hotspots: HotspotView[] = flows
    .flatMap((fv) => {
      const f = flowsById.get(fv.id)!;
      return f.hotspots
        .filter((h) => h.failed > 0)
        .map((h) => ({
          flow: fv.displayName,
          platform: fv.platform,
          command: h.commandType,
          target: h.failedTargets.length > 0 ? h.failedTargets.join(" | ") : h.definitionTarget,
          definition: h.definitionTarget,
          failed: h.failed,
          reached: h.reached,
          ratePercent: pct(h.rate),
        }));
    })
    .sort((a, b) => b.ratePercent - a.ratePercent || b.failed - a.failed || (a.flow < b.flow ? -1 : 1));

  const t = analysis.totals;
  // The top 3 active signatures, plus any tied with the third (no arbitrary cut).
  const active = signatures.filter((s) => s.active);
  const cut = active[2]?.count;
  const top = active.filter((s, i) => i < 3 || s.count === cut);
  const topShare = top.reduce((n, s) => n + s.sharePercent, 0);
  let lead: string | null = null;
  if (t.failed === 0) lead = t.executions > 0 ? `All ${plural(t.executions, "run")} passed.` : null;
  else if (top.length === 0) lead = `No failure in the last 3 sessions; ${plural(t.failed, "earlier failure")} (inactive signatures).`;
  else lead = `${top.length === 1 ? "This signature accounts" : `These ${top.length} signatures account`} for ${pct(topShare / 100)}% of failures.`;
  const flaky = analysis.flows.filter((f) => f.health === "flaky").length;
  const tile = (n: number, one: string, many: string, tone: "red" | "amber" | "none") => ({ label: n === 1 ? one : many, value: String(n), tone });
  const tiles: ReportView["tiles"] = [
    tile(t.executions, "flow run", "flow runs", "none"),
    ...(t.passed > 0 ? [{ label: "passed", value: `${pct(t.passed / t.executions)}%`, tone: "none" as const }] : []),
    ...(t.failed > 0 ? [tile(t.failed, "failed", "failed", "red")] : []),
    ...(flaky > 0 ? [tile(flaky, "flaky flow", "flaky flows", "amber")] : []),
    ...(analysis.signatures.length > 0 ? [tile(analysis.signatures.length, "signature", "signatures", "none")] : []),
  ];
  const failingSince = new Map<string, number>();
  for (const f of analysis.flows) {
    if (f.changedWithBuild?.outcome === "failed") failingSince.set(f.changedWithBuild.since, (failingSince.get(f.changedWithBuild.since) ?? 0) + 1);
  }
  const minorParts = [
    ...[...failingSince.entries()].map(([b, n]) => `${plural(n, "flow")} failing since ${shortBuild(b)}`),
    t.recoveredOnRetry > 0 ? `${plural(t.recoveredOnRetry, "run")} recovered on retry (inferred)` : null,
    t.warnedSteps > 0 ? `${plural(t.warnedSteps, "warned step")} (optional steps that failed)` : null,
  ].filter((x): x is string => x !== null);

  const first = analysis.sessions[0]?.startedAtLocal ?? null;
  const last = analysis.sessions[analysis.sessions.length - 1]?.startedAtLocal ?? null;
  const spanDays = first && last ? (Date.parse(`${last}Z`) - Date.parse(`${first}Z`)) / 86_400_000 : 0;
  const retentionWarning =
    analysis.sessions.length > 0 && (meta.defaultFolder || spanDays >= MAESTRO_RETENTION_DAYS - 1)
      ? `Maestro deletes session folders older than ${MAESTRO_RETENTION_DAYS} days from its output folder on every run, so older sessions may be gone.`
      : null;

  const notices: string[] = [
    ...load.errors.map((e) => `error: ${e}`),
    ...load.incomplete.flatMap((i) => i.reasons.map((r) => `incomplete session ${i.id} (not counted): ${r}`)),
    ...load.duplicates.map((d) => `duplicate session ${d.id} analysed once`),
    ...load.skipped.filter((s) => !s.reason.startsWith("session log only")).map((s) => `skipped ${s.folder}: ${s.reason}`),
    ...load.sessions.flatMap((s) => s.notes.map((n) => `session ${s.id}: ${n}`)),
    ...load.sessions.flatMap((s) => s.flows.flatMap((f) => f.notes.map((n) => `${f.folder}: ${n}`))),
  ].map((n) => (options.logs ? n : n.replace(/\blogs\/[^\s:,]+/g, "a log file")));
  const logOnly = load.skipped.filter((s) => s.reason.startsWith("session log only")).length;
  if (logOnly > 0 && analysis.sessions.length === 0) {
    notices.push(`${logOnly} session folder(s) hold only maestro.log: the flows were written to --test-output-dir; pass that folder`);
  }

  return cleanDeep({
    tool: { name: "maestro-triage", version: meta.version },
    inputs: meta.inputs,
    platformFilter: meta.platformFilter,
    platforms: [...new Set(analysis.flows.map((f) => f.identity.platform))].sort() as Platform[],
    range: { from: short(first), to: short(last), text: rangeText(short(first), short(last)), sessions: analysis.sessions.length, runs: t.executions, retentionWarning },
    lead,
    tiles,
    minor: minorParts.length > 0 ? minorParts.join(" · ") : null,
    grid,
    signatures,
    flows,
    hotspots,
    evidence: signatures.map((s) => s.evidence),
    ambiguous: analysis.ambiguous.map((a) => ({ flow: a.identity.flowName, session: a.session, folder: a.folder, outcome: a.outcome })),
    notices: notices.filter((n) => !isDetail(n)),
    details: notices.filter(isDetail),
    terms: TERMS,
  });
}

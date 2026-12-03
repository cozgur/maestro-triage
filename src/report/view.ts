// Report view model shared by the terminal, HTML and JSON outputs. All
// wording rules live here (docs/brief.md): "N failures share this signature",
// "these signatures account for X% of failures", "matched by name and file
// name", and the terms recovered on retry / flaky flow / mixed outcomes.
import type { Analysis, FlowHealth, LoadResult, Platform, Signature } from "../index.ts";

export const STRIP_LENGTH = 10;

export interface ReportOptions {
  screenshots: boolean;
  logs: boolean;
}

export type StripCell = "passed" | "failed" | "recovered";

export interface EvidenceView {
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
  message: string;
  classes: { class: string; count: number; evidence: string }[];
  count: number;
  sharePercent: number;
  countText: string;
  status: Signature["status"];
  statusText: string;
  flows: string[];
  platforms: Platform[];
  sessions: number[];
  evidence: EvidenceView;
}

export interface FlowView {
  name: string;
  /** Name for display: adds the file name when another flow shares the name. */
  displayName: string;
  fileName: string | null;
  platform: Platform;
  suiteLabel: string | null;
  matchedBy: string;
  health: FlowHealth["health"];
  healthText: string;
  healthEvidence: string;
  runs: number;
  failed: number;
  recoveredText: string | null;
  strip: { session: number; cell: StripCell }[];
  hotspots: { step: string; reached: number; failed: number; ratePercent: number }[];
  definitionChanges: string[];
  warnings: number;
}

export interface ReportView {
  tool: { name: string; version: string };
  inputs: string[];
  platformFilter: Platform | null;
  platforms: Platform[];
  summary: {
    sessions: number;
    executions: number;
    passed: number;
    failed: number;
    recoveredOnRetry: number;
    warnedSteps: number;
    flows: number;
    flaky: number;
    mixedOutcomes: number;
    signatures: number;
    topShareText: string | null;
  };
  signatures: SignatureView[];
  flows: FlowView[];
  ambiguous: { key: string; session: number; folder: string; outcome: string }[];
  notices: string[];
  terms: { term: string; meaning: string }[];
}

const pct = (x: number): number => Math.round(x * 1000) / 10;

/** A step identity for display: occurrence #1 is implied. */
export function stepLabel(id: string): string {
  return id.replace(/#1(?=\/|$)/g, "");
}

const STATUS_TEXT: Record<Signature["status"], string> = {
  new: "new: first seen within the last 3 sessions",
  recurring: "recurring: seen before and within the last 3 sessions",
  resurfaced: "resurfaced: back after at least 3 sessions without it",
  inactive: "inactive: not seen in the last 3 sessions",
};

export const TERMS = [
  { term: "recovered on retry", meaning: "the run passed after a retry block recovered; inferred from command order" },
  { term: "flaky flow", meaning: "both outcomes on the same build, platform and device (needs run-meta.json)" },
  { term: "mixed outcomes", meaning: "both outcomes, but no build info shows them on the same build" },
  { term: "signature", meaning: "failing command + target + normalized message; a shared signature is not a shared root cause" },
];

function healthText(f: FlowHealth): string {
  const n = f.executions.length;
  if (f.health === "consistent") return f.failed === 0 ? `passed in all ${n} runs` : `failed in all ${n} runs`;
  if (f.health === "flaky") return "flaky flow";
  return `mixed outcomes across ${n} runs`;
}

export function buildView(
  load: LoadResult,
  analysis: Analysis,
  meta: { version: string; inputs: string[]; platformFilter: Platform | null },
  options: ReportOptions,
): ReportView {
  const sessionId = new Map(analysis.sessions.map((s) => [s.index, s.id]));
  const flowByFolder = new Map<string, LoadResult["sessions"][number]["flows"][number]>(
    load.sessions.flatMap((s) => s.flows.map((f) => [`${s.root}:${f.folder}`, f] as const)),
  );
  const sessionRoot = new Map(analysis.sessions.map((s) => [s.index, s.root]));
  const flowsByKey = new Map(analysis.flows.map((f) => [f.key, f]));

  const signatures: SignatureView[] = analysis.signatures.map((s, i) => {
    const latest = s.evidence[s.evidence.length - 1]!;
    const flow = flowByFolder.get(`${sessionRoot.get(latest.session)}:${latest.folder}`);
    const logs = options.logs
      ? (flow?.artifacts ?? []).filter((a) => (a.kind === "MAESTRO_LOG" || a.kind === "DEVICE_LOG") && a.path !== null).map((a) => a.path!)
      : [];
    const platforms = [...new Set(s.flows.map((k) => flowsByKey.get(k)?.platform ?? "unknown"))].sort() as Platform[];
    return {
      id: s.id,
      rank: i + 1,
      command: s.commandType,
      target: s.target,
      message: s.message,
      classes: s.classes,
      count: s.count,
      sharePercent: pct(s.shareOfFailures),
      countText: s.count === 1 ? "1 failure has this signature" : `${s.count} failures share this signature`,
      status: s.status,
      statusText: STATUS_TEXT[s.status],
      flows: s.flows.map((k) => flowsByKey.get(k)?.flowName ?? k),
      platforms,
      sessions: s.sessions,
      evidence: {
        root: sessionRoot.get(latest.session) ?? 0,
        session: sessionId.get(latest.session) ?? String(latest.session),
        flowFolder: latest.folder,
        step: latest.seq + 1,
        screenshot: options.screenshots ? latest.screenshot : null,
        hierarchy: latest.hierarchy,
        logs,
      },
    };
  });

  const top = signatures.slice(0, 3);
  const topShare = top.reduce((n, s) => n + s.sharePercent, 0);
  const flows: FlowView[] = analysis.flows.map((f) => {
    const runs = f.executions.length;
    const strip = f.executions.slice(-STRIP_LENGTH).map((e) => ({
      session: e.session,
      cell: (e.outcome === "failed" ? "failed" : e.recoveredOnRetry ? "recovered" : "passed") as StripCell,
    }));
    const shared = analysis.flows.filter((x) => x.flowName === f.flowName).length > 1;
    return {
      name: f.flowName,
      displayName: shared && f.fileName ? `${f.flowName} (${f.fileName}.yaml)` : f.flowName,
      fileName: f.fileName,
      platform: f.platform,
      suiteLabel: f.suiteLabel,
      matchedBy: f.matchedBy === "name+file" ? "matched by name and file name" : "matched by name",
      health: f.health,
      healthText: healthText(f),
      healthEvidence: f.healthEvidence,
      runs,
      failed: f.failed,
      recoveredText: f.recoveredOnRetry > 0 ? `recovered on retry in ${f.recoveredOnRetry} of ${runs} runs (inferred)` : null,
      strip,
      hotspots: f.hotspots
        .filter((h) => h.failed > 0)
        .map((h) => ({ step: stepLabel(h.step), reached: h.reached, failed: h.failed, ratePercent: pct(h.rate) })),
      definitionChanges: f.definitionChanges.map(
        (c) =>
          `definition changed at session ${c.session} (after ${c.previousSession}): ${c.added.length} step(s) added, ${c.removed.length} removed`,
      ),
      warnings: analysis.warnings.filter((w) => w.flow === f.key).length,
    };
  });
  // Unstable first, then by failures.
  const order = { flaky: 0, "mixed-outcomes": 1, consistent: 2 } as const;
  flows.sort(
    (a, b) => order[a.health] - order[b.health] || b.failed - a.failed || (a.displayName < b.displayName ? -1 : a.displayName > b.displayName ? 1 : 0),
  );

  const notices: string[] = [
    ...load.errors.map((e) => `error: ${e}`),
    ...load.incomplete.map((i) => `incomplete session ${i.id} (not counted): ${i.reasons.length} problem(s)`),
    ...load.duplicates.map((d) => `duplicate session ${d.id} analysed once`),
    ...load.skipped.filter((s) => !s.reason.startsWith("session log only")).map((s) => `skipped ${s.folder}: ${s.reason}`),
  ];
  const logOnly = load.skipped.filter((s) => s.reason.startsWith("session log only")).length;
  if (logOnly > 0 && analysis.sessions.length === 0) {
    notices.push(`${logOnly} session folder(s) hold only maestro.log: the flows were written to --test-output-dir; pass that folder`);
  }

  return {
    tool: { name: "maestro-triage", version: meta.version },
    inputs: meta.inputs,
    platformFilter: meta.platformFilter,
    platforms: [...new Set(analysis.flows.map((f) => f.platform))].sort() as Platform[],
    summary: {
      sessions: analysis.sessions.length,
      executions: analysis.totals.executions,
      passed: analysis.totals.passed,
      failed: analysis.totals.failed,
      recoveredOnRetry: analysis.totals.recoveredOnRetry,
      warnedSteps: analysis.totals.warnedSteps,
      flows: analysis.flows.length,
      flaky: analysis.flows.filter((f) => f.health === "flaky").length,
      mixedOutcomes: analysis.flows.filter((f) => f.health === "mixed-outcomes").length,
      signatures: analysis.signatures.length,
      topShareText:
        top.length === 0
          ? null
          : `${top.length === 1 ? "This signature accounts" : `These ${top.length} signatures account`} for ${pct(topShare / 100)}% of failures`,
    },
    signatures,
    flows,
    ambiguous: analysis.ambiguous,
    notices,
    terms: TERMS,
  };
}

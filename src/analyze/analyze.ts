// Cross-run analysis of a LoadResult. Deterministic rules only; see
// docs/analysis.md for each rule and the evidence it needs.
import { createHash } from "node:crypto";
import type { FlowExecution, LoadResult, Session } from "../model.ts";
import { classify, type FailureClass } from "./classify.ts";
import { normalize, normalizeTarget } from "./normalize.ts";
import { definitionPrefix, failureLeaf, stepIdentities } from "./stepIds.ts";
import type { Platform } from "../model.ts";
import type {
  AmbiguousExecution,
  AnalysedSession,
  Analysis,
  AnalysisOptions,
  DefinitionChange,
  Evidence,
  FlowHealth,
  FlowIdentityFields,
  Health,
  Hotspot,
  Signature,
  SignatureStatus,
  Warning,
} from "./types.ts";

/** W: the signature status window, in sessions in which an affected flow ran. */
export const STATUS_WINDOW_SESSIONS = 3;
export const DEFAULT_OPTIONS: AnalysisOptions = { statusWindowSessions: STATUS_WINDOW_SESSIONS };

interface Exec {
  session: number;
  run: Session;
  flow: FlowExecution;
  ids: Map<number, string>;
}

/** Sessions in time order: folder timestamp, then root and folder for a stable order. */
function orderSessions(sessions: Session[]): Session[] {
  return [...sessions].sort((a, b) => {
    const ta = a.startedAtLocal ?? "￿";
    const tb = b.startedAtLocal ?? "￿";
    if (ta !== tb) return ta < tb ? -1 : 1;
    if (a.root !== b.root) return a.root - b.root;
    return a.folder < b.folder ? -1 : a.folder > b.folder ? 1 : 0;
  });
}

function signatureKey(commandType: string, target: string, message: string): string {
  return JSON.stringify([commandType, target, message]);
}

function shortId(key: string): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 10);
}

/** Comparable group for flaky claims: same build, platform and device configuration. Null without a build id. */
function groupOf(e: Exec): string | null {
  const m = e.run.runMeta;
  if (!m?.buildId) return null;
  return JSON.stringify([m.buildId, e.flow.platform, m.deviceModel, m.osVersion]);
}

const sessionsText = (list: number[]): string => `${list.length === 1 ? "session" : "sessions"} ${list.join(", ")}`;

interface HealthResult {
  health: Health;
  evidence: string;
  changedWithBuild: { since: string; outcome: "passed" | "failed" } | null;
}

function health(execs: Exec[]): HealthResult {
  const passed = execs.filter((e) => e.flow.outcome === "passed");
  const failed = execs.filter((e) => e.flow.outcome === "failed");
  if (passed.length === 0 || failed.length === 0) {
    return {
      health: failed.length === 0 ? "passing" : "failing",
      evidence: `${failed.length === 0 ? "passed" : "failed"} in all ${execs.length} runs`,
      changedWithBuild: null,
    };
  }
  const groups = new Map<string, Exec[]>();
  for (const e of execs) {
    const g = groupOf(e);
    if (g !== null) groups.set(g, [...(groups.get(g) ?? []), e]);
  }
  for (const [g, list] of groups) {
    const p = list.filter((e) => e.flow.outcome === "passed").map((e) => e.session);
    const f = list.filter((e) => e.flow.outcome === "failed").map((e) => e.session);
    if (p.length > 0 && f.length > 0) {
      const [build, platform, model, os] = JSON.parse(g) as (string | null)[];
      return {
        health: "flaky",
        evidence: `both outcomes on build ${build} (${platform}, ${model ?? "device model unknown"}, OS ${os ?? "unknown"}): failed in ${sessionsText(f)}, passed in ${sessionsText(p)}`,
        changedWithBuild: null,
      };
    }
  }
  const withoutBuild = execs.filter((e) => groupOf(e) === null).length;
  if (withoutBuild > 0) {
    return {
      health: "mixed-outcomes",
      evidence: `${withoutBuild} of ${execs.length} runs have no build id (run-meta.json), so flakiness cannot be claimed`,
      changedWithBuild: null,
    };
  }
  // Every run has a build id and no group shows both outcomes. "Changed with build" needs more:
  // at least two builds, one outcome per build (across devices too), and builds in contiguous
  // blocks of sessions (a build that comes back after another makes the order ambiguous).
  const blocks: { build: string; outcome: "passed" | "failed"; runs: number }[] = [];
  let consistent = true;
  for (const e of execs) {
    const id = e.run.runMeta!.buildId!;
    const last = blocks[blocks.length - 1];
    if (last && last.build === id) {
      if (last.outcome !== e.flow.outcome) consistent = false;
      last.runs++;
    } else {
      if (blocks.some((x) => x.build === id)) consistent = false;
      blocks.push({ build: id, outcome: e.flow.outcome, runs: 1 });
    }
  }
  if (!consistent || blocks.length < 2) {
    return {
      health: "mixed-outcomes",
      evidence: `mixed outcomes across ${execs.length} runs; builds do not separate them (${blocks.map((x) => x.build).join(", ")})`,
      changedWithBuild: null,
    };
  }
  const latest = blocks[blocks.length - 1]!.outcome;
  let since = blocks.length - 1;
  while (since > 0 && blocks[since - 1]!.outcome === latest) since--;
  const word = latest === "failed" ? "failing" : "passing";
  return {
    health: "changed-with-build",
    evidence: `${word} since build ${blocks[since]!.build}: ${blocks.map((x) => `${x.build} ${x.outcome} ${x.runs}/${x.runs}`).join(", ")}`,
    changedWithBuild: { since: blocks[since]!.build, outcome: latest },
  };
}

function hotspots(execs: Exec[]): Hotspot[] {
  const reached = new Map<string, number>();
  const failed = new Map<string, number>();
  const info = new Map<string, { commandType: string; definitionTarget: string; failedTargets: string[] }>();
  for (const e of execs) {
    const seen = new Set<string>();
    for (const s of e.flow.steps) {
      if (s.status === "SKIPPED") continue;
      const id = e.ids.get(s.seq)!;
      if (!info.has(id)) info.set(id, { commandType: s.commandType, definitionTarget: normalizeTarget(s.commandType, s.definitionTarget), failedTargets: [] });
      if (!seen.has(id)) {
        seen.add(id);
        reached.set(id, (reached.get(id) ?? 0) + 1);
      }
    }
    const leaf = failureLeaf(e.flow);
    if (leaf) {
      const id = e.ids.get(leaf.seq)!;
      failed.set(id, (failed.get(id) ?? 0) + 1);
      const t = normalizeTarget(leaf.commandType, leaf.target);
      const targets = info.get(id)!.failedTargets;
      if (!targets.includes(t)) targets.push(t);
    }
  }
  return [...reached.entries()]
    .map(([step, r]) => ({ step, ...info.get(step)!, reached: r, failed: failed.get(step) ?? 0, rate: (failed.get(step) ?? 0) / r }))
    .sort((a, b) => b.rate - a.rate || b.failed - a.failed || (a.step < b.step ? -1 : 1));
}

/**
 * The definition is the sequence of top-level step identities. A passed
 * execution shows the whole sequence; a failed one shows a prefix up to the
 * failing step. A change is recorded when an execution cannot belong to the
 * definition seen so far.
 */
function definitionChanges(execs: Exec[]): DefinitionChange[] {
  const changes: DefinitionChange[] = [];
  let current: string[] | null = null;
  let complete = false;
  let since = 0;
  const isPrefix = (a: string[], b: string[]): boolean => a.length <= b.length && a.every((x, i) => x === b[i]);
  for (const e of execs) {
    const seq = definitionPrefix(e.flow).map((s) => e.ids.get(s.seq)!);
    const done = e.flow.outcome === "passed";
    if (current === null) {
      [current, complete, since] = [seq, done, e.session];
      continue;
    }
    let compatible: boolean;
    if (complete && done) compatible = seq.length === current.length && isPrefix(seq, current);
    else if (complete) compatible = isPrefix(seq, current);
    else if (done) compatible = isPrefix(current, seq);
    else compatible = isPrefix(seq, current) || isPrefix(current, seq);
    if (!compatible) {
      changes.push({
        session: e.session,
        previousSession: since,
        added: seq.filter((x) => !current!.includes(x)),
        removed: complete && done ? current.filter((x) => !seq.includes(x)) : [],
      });
      [current, complete] = [seq, done];
    } else if (done && !complete) {
      [current, complete] = [seq, true];
    } else if (!complete && seq.length > current.length) {
      current = seq;
    }
    since = e.session;
  }
  return changes;
}

/**
 * Signature status relative to the end of the analysed range. `ranIn` are the
 * sessions in which an affected flow ran (in order); `seen` those with the
 * signature. With W = window, checked in this order:
 *   since-first-run - the flows ran in W sessions or fewer and the signature
 *                     is there since their first one: too little history to
 *                     tell new from recurring
 *   inactive   - last seen more than W sessions ago
 *   resurfaced - last seen within the last W, after a gap of at least W
 *   new        - first seen within the last W
 *   recurring  - seen in two or more sessions, last seen within the last W
 */
export function signatureStatus(
  seen: number[],
  ranIn: number[],
  window: number,
): { status: SignatureStatus; absentBefore: number; absentSince: number } {
  const first = seen[0]!;
  const last = seen[seen.length - 1]!;
  const recent = new Set(ranIn.slice(-window));
  const absentSince = ranIn.filter((s) => s > last).length;
  const previous = seen.length >= 2 ? seen[seen.length - 2]! : null;
  const absentBefore = previous === null ? 0 : ranIn.filter((s) => s > previous && s < last).length;
  let status: SignatureStatus;
  if (ranIn.length <= window && first === ranIn[0]) status = "since-first-run";
  else if (!recent.has(last)) status = "inactive";
  else if (previous !== null && absentBefore >= window) status = "resurfaced";
  else if (recent.has(first)) status = "new";
  else status = "recurring";
  return { status, absentBefore, absentSince };
}

function identityOf(e: Exec): { id: string; identity: FlowIdentityFields } {
  const [suiteLabel, platform, flowName, fileName] = JSON.parse(e.flow.identity.key) as [string, Platform, string, string];
  return {
    id: shortId(e.flow.identity.key),
    identity: { suiteLabel: suiteLabel || null, platform, flowName, fileName: fileName || null },
  };
}

export function analyze(load: LoadResult, options: AnalysisOptions = DEFAULT_OPTIONS): Analysis {
  const ordered = orderSessions(load.sessions);
  const sessions: AnalysedSession[] = ordered.map((s, i) => ({
    index: i + 1,
    root: s.root,
    id: s.id,
    folder: s.folder,
    startedAtLocal: s.startedAtLocal,
    buildId: s.runMeta?.buildId ?? null,
  }));

  const all: Exec[] = ordered.flatMap((run, i) => run.flows.map((flow) => ({ session: i + 1, run, flow, ids: stepIdentities(flow) })));

  // A key that is ambiguous in any session is never aggregated (it may mix two flows).
  const ambiguousKeys = new Set(all.filter((e) => e.flow.identity.ambiguous).map((e) => e.flow.identity.key));
  const ambiguous: AmbiguousExecution[] = all
    .filter((e) => ambiguousKeys.has(e.flow.identity.key))
    .map((e) => ({ ...identityOf(e), session: e.session, folder: e.flow.folder, outcome: e.flow.outcome }));
  const execs = all.filter((e) => !ambiguousKeys.has(e.flow.identity.key));

  const warnings: Warning[] = execs.flatMap((e) =>
    e.flow.steps
      .filter((s) => s.status === "WARNED")
      .map((s) => ({
        flow: shortId(e.flow.identity.key),
        session: e.session,
        folder: e.flow.folder,
        seq: s.seq,
        commandType: s.commandType,
        target: s.target,
        message: s.error?.message ?? null,
      })),
  );

  // Signatures.
  const totalFailures = execs.filter((e) => e.flow.outcome === "failed").length;
  const sigs = new Map<string, { exemplar: { commandType: string; target: string; message: string }; execs: Exec[]; leafSeqs: number[] }>();
  const sigOf = new Map<Exec, string>();
  for (const e of execs) {
    const leaf = failureLeaf(e.flow);
    if (!leaf) continue;
    const target = normalizeTarget(leaf.commandType, leaf.target);
    const message = normalize(leaf.error?.message ?? "");
    const key = signatureKey(leaf.commandType, target, message);
    const entry = sigs.get(key) ?? { exemplar: { commandType: leaf.commandType, target, message }, execs: [], leafSeqs: [] };
    entry.execs.push(e);
    entry.leafSeqs.push(leaf.seq);
    sigs.set(key, entry);
    sigOf.set(e, shortId(key));
  }
  const classRules: Partial<Record<FailureClass, string>> = {};
  const signatures: Signature[] = [...sigs.entries()].map(([key, s]) => {
    const keys = [...new Set(s.execs.map((e) => e.flow.identity.key))];
    const flows = keys.map(shortId).sort();
    const sessionsWith = [...new Set(s.execs.map((e) => e.session))].sort((a, b) => a - b);
    const ranIn = [...new Set(execs.filter((e) => keys.includes(e.flow.identity.key)).map((e) => e.session))].sort((a, b) => a - b);
    const { status, absentBefore, absentSince } = signatureStatus(sessionsWith, ranIn, options.statusWindowSessions);
    const byClass = new Map<string, { class: FailureClass; count: number }>();
    s.execs.forEach((e, i) => {
      const c = classify(e.flow, e.flow.steps.find((st) => st.seq === s.leafSeqs[i])!);
      classRules[c.class] = c.evidence;
      const entry = byClass.get(c.class) ?? { class: c.class, count: 0 };
      entry.count++;
      byClass.set(c.class, entry);
    });
    const classes = [...byClass.values()].sort((a, b) => b.count - a.count || (a.class < b.class ? -1 : 1));
    const evidence: Evidence[] = s.execs.map((e, i) => {
      const st = e.flow.steps.find((x) => x.seq === s.leafSeqs[i])!;
      return {
        session: e.session,
        folder: e.flow.folder,
        seq: st.seq,
        screenshot: st.artifacts.find((a) => a.kind === "SCREENSHOT")?.path ?? null,
        hierarchy: st.artifacts.find((a) => a.kind === "SCREEN_HIERARCHY")?.path ?? null,
      };
    });
    return {
      id: shortId(key),
      ...s.exemplar,
      classes,
      count: s.execs.length,
      shareOfFailures: totalFailures === 0 ? 0 : s.execs.length / totalFailures,
      flows,
      sessions: sessionsWith,
      status,
      absentBeforeLatest: absentBefore,
      absentSinceLatest: absentSince,
      firstSeen: sessionsWith[0]!,
      lastSeen: sessionsWith[sessionsWith.length - 1]!,
      evidence,
    };
  });
  signatures.sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : 1));

  // Flow health.
  const byKey = new Map<string, Exec[]>();
  for (const e of execs) byKey.set(e.flow.identity.key, [...(byKey.get(e.flow.identity.key) ?? []), e]);
  const flows: FlowHealth[] = [...byKey.values()].map((list) => {
    const f = list[0]!.flow;
    const h = health(list);
    return {
      ...identityOf(list[0]!),
      matchedBy: f.identity.matchedBy,
      health: h.health,
      healthEvidence: h.evidence,
      changedWithBuild: h.changedWithBuild,
      executions: list.map((e) => {
        const leaf = failureLeaf(e.flow);
        const c = leaf ? classify(e.flow, leaf) : null;
        return {
          session: e.session,
          folder: e.flow.folder,
          outcome: e.flow.outcome,
          recoveredOnRetry: e.flow.recoveredOnRetry,
          warnedSteps: e.flow.warnedSteps,
          signature: sigOf.get(e) ?? null,
          failingStep: leaf ? e.ids.get(leaf.seq)! : null,
          failureClass: c?.class ?? null,
        };
      }),
      passed: list.filter((e) => e.flow.outcome === "passed").length,
      failed: list.filter((e) => e.flow.outcome === "failed").length,
      recoveredOnRetry: list.filter((e) => e.flow.recoveredOnRetry).length,
      hotspots: hotspots(list),
      definitionChanges: definitionChanges(list),
    };
  });
  flows.sort((a, b) => (a.id < b.id ? -1 : 1));

  return {
    sessions,
    flows,
    signatures,
    warnings,
    classRules,
    ambiguous,
    totals: {
      executions: execs.length,
      passed: execs.filter((e) => e.flow.outcome === "passed").length,
      failed: totalFailures,
      recoveredOnRetry: execs.filter((e) => e.flow.recoveredOnRetry).length,
      warnedSteps: warnings.length,
    },
    options,
  };
}

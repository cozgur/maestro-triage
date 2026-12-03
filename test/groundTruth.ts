// Compares an analysis of the history corpus with ci/flows/history/ground-truth.json.
// Used by test/history.test.ts and scripts/ci/accuracy.ts (README table).
import type { Analysis, FlowHealth } from "../src/index.ts";
import { isYamlTopLevel, stepIdentities } from "../src/analyze/stepIds.ts";
import type { FlowExecution, LoadResult } from "../src/index.ts";

export interface GroundTruth {
  sessions: number;
  statusWindowSessions: number;
  flows: Record<
    string,
    {
      failures: Record<string, string>;
      recoveredOnRetry?: number[];
      definitionChangedAt?: number[];
      health: Record<string, string>;
    }
  >;
  failingSteps: Record<string, { commandType: string; target: string; class: string }>;
  signatureStatus: Record<string, string>;
  hotspots: Record<string, { step: number; reached: number; failed: number }[]>;
}

export interface Check {
  category: string;
  what: string;
  expected: string;
  actual: string;
  ok: boolean;
  /** The expectation is a finding (a failure, a recovery, a change), not its absence. */
  positive: boolean;
}

export const CATEGORIES = [
  "execution outcome",
  "recovered on retry",
  "failing step",
  "failure class",
  "signature grouping",
  "signature status",
  "flow health",
  "hotspot",
  "definition change",
  "no extra findings",
] as const;

const sessionsList = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

export function compare(gt: GroundTruth, variant: string, analysis: Analysis, load: LoadResult): Check[] {
  const checks: Check[] = [];
  const add = (category: string, what: string, expected: unknown, actual: unknown, positive = true): void => {
    const e = JSON.stringify(expected);
    const a = JSON.stringify(actual);
    checks.push({ category, what: `${variant}: ${what}`, expected: e, actual: a, ok: e === a, positive });
  };
  add("execution outcome", "sessions analysed", gt.sessions, analysis.sessions.length);

  const flowByName = (name: string): FlowHealth | undefined => analysis.flows.find((f) => f.identity.flowName === name);
  const sigById = new Map(analysis.signatures.map((s) => [s.id, s]));

  for (const [name, exp] of Object.entries(gt.flows)) {
    const flow = flowByName(name);
    for (const s of sessionsList(gt.sessions)) {
      const e = flow?.executions.find((x) => x.session === s);
      const fails = String(s) in exp.failures;
      add("execution outcome", `${name} session ${s}`, fails ? "failed" : "passed", e?.outcome ?? "missing", fails);
      const recovers = (exp.recoveredOnRetry ?? []).includes(s);
      add("recovered on retry", `${name} session ${s}`, recovers, e?.recoveredOnRetry ?? "missing", recovers);
      const label = exp.failures[String(s)];
      if (label !== undefined) {
        const want = gt.failingSteps[`${name}/${label}`]!;
        const sig = e?.signature ? sigById.get(e.signature) : undefined;
        add("failing step", `${name} session ${s}`, [want.commandType, want.target], sig ? [sig.commandType, sig.target] : "missing");
        add("failure class", `${name} session ${s}`, want.class, e?.failureClass ?? "missing");
      }
    }
    add("flow health", name, exp.health[variant], flow?.health ?? "missing", exp.health[variant] !== "consistent");
    const changes = exp.definitionChangedAt ?? [];
    add("definition change", name, changes, flow?.definitionChanges.map((c) => c.session) ?? "missing", changes.length > 0);
    // Nothing beyond the designed findings: no failure leaks into a passed execution, every failure is in one hotspot.
    const passedWithFinding = (flow?.executions ?? []).filter(
      (x) => x.outcome === "passed" && (x.signature !== null || x.failingStep !== null || x.failureClass !== null),
    );
    add("no extra findings", `${name}: passed executions without a signature`, 0, passedWithFinding.length, false);
    add("no extra findings", `${name}: hotspot failures = failed executions`, Object.keys(exp.failures).length,
      (flow?.hotspots ?? []).reduce((n, h) => n + h.failed, 0), false);
  }

  // Each expected failure group is exactly one signature, with exactly its sessions and flow.
  for (const [ref, status] of Object.entries(gt.signatureStatus)) {
    const [name, label] = ref.split("/") as [string, string];
    const flow = flowByName(name);
    const expectedSessions = Object.entries(gt.flows[name]!.failures)
      .filter(([, l]) => l === label)
      .map(([s]) => Number(s));
    const ids = new Set(
      (flow?.executions ?? []).filter((e) => expectedSessions.includes(e.session)).map((e) => e.signature ?? "none"),
    );
    const sig = ids.size === 1 ? sigById.get([...ids][0]!) : undefined;
    add("signature grouping", ref, { signatures: 1, sessions: expectedSessions, flows: 1 }, {
      signatures: ids.size,
      sessions: sig?.sessions ?? [],
      flows: sig?.flows.length ?? 0,
    });
    add("signature status", ref, status, sig?.status ?? "missing");
  }

  const expectedFailures = Object.values(gt.flows).reduce((n, f) => n + Object.keys(f.failures).length, 0);
  add("no extra findings", "number of signatures", Object.keys(gt.signatureStatus).length, analysis.signatures.length, false);
  add("no extra findings", "failures in signatures", expectedFailures, analysis.signatures.reduce((n, x) => n + x.count, 0), false);
  add("no extra findings", "failed executions", expectedFailures, analysis.totals.failed, false);
  add("no extra findings", "warnings", 0, analysis.warnings.length, false);
  add("no extra findings", "ambiguous executions", 0, analysis.ambiguous.length, false);

  // Hotspots by 1-based YAML top-level position, named from the execution with the longest top level.
  for (const [name, list] of Object.entries(gt.hotspots)) {
    const flow = flowByName(name);
    const owner = load.sessions
      .flatMap((s) => s.flows.filter((f) => f.flowName === name))
      .reduce<FlowExecution | undefined>((best, f) => (!best || f.steps.filter(isYamlTopLevel).length > best.steps.filter(isYamlTopLevel).length ? f : best), undefined);
    const ids = owner ? stepIdentities(owner) : new Map<number, string>();
    const top = owner ? owner.steps.filter(isYamlTopLevel) : [];
    for (const h of list) {
      const id = top[h.step - 1] ? ids.get(top[h.step - 1]!.seq) : undefined;
      const found = id ? flow?.hotspots.find((x) => x.step === id) : undefined;
      add("hotspot", `${name} step ${h.step}`, [h.reached, h.failed], found ? [found.reached, found.failed] : "missing", h.failed > 0);
    }
  }
  return checks;
}

export function accuracyTable(all: Check[]): string {
  const pct = (ok: number, n: number): string => (n === 0 ? "n/a" : `${((ok / n) * 100).toFixed(1)}%`);
  const rows = CATEGORIES.map((c) => {
    const list = all.filter((x) => x.category === c);
    const pos = list.filter((x) => x.positive);
    const ok = list.filter((x) => x.ok).length;
    return `| ${c} | ${list.length} | ${pos.length} | ${pos.filter((x) => x.ok).length} | ${list.length - pos.length} | ${list.filter((x) => !x.positive && x.ok).length} | ${pct(ok, list.length)} |`;
  });
  const pos = all.filter((x) => x.positive);
  const neg = all.filter((x) => !x.positive);
  const total = all.filter((x) => x.ok).length;
  return [
    "| Check | Checks | Expected findings | Matched | Expected absences | Matched | Conformance |",
    "|-------|-------:|------------------:|--------:|------------------:|--------:|------------:|",
    ...rows,
    `| **all** | **${all.length}** | **${pos.length}** | **${pos.filter((x) => x.ok).length}** | **${neg.length}** | **${neg.filter((x) => x.ok).length}** | **${pct(total, all.length)}** |`,
  ].join("\n");
}

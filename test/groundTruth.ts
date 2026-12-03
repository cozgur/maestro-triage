// Compares an analysis of the history corpus with ci/flows/history/ground-truth.json.
// Used by test/history.test.ts and scripts/ci/accuracy.ts (README table).
import type { Analysis, FlowHealth } from "../src/index.ts";
import { isYamlTopLevel, stepIdentities } from "../src/analyze/stepIds.ts";
import type { FlowExecution, LoadResult } from "../src/index.ts";

export interface GroundTruth {
  sessions: number;
  resurfaceAfterAbsentSessions: number;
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
] as const;

const sessionsList = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

export function compare(gt: GroundTruth, variant: string, analysis: Analysis, load: LoadResult): Check[] {
  const checks: Check[] = [];
  const add = (category: string, what: string, expected: unknown, actual: unknown): void => {
    const e = JSON.stringify(expected);
    const a = JSON.stringify(actual);
    checks.push({ category, what: `${variant}: ${what}`, expected: e, actual: a, ok: e === a });
  };
  add("execution outcome", "sessions analysed", gt.sessions, analysis.sessions.length);

  const flowByName = (name: string): FlowHealth | undefined => analysis.flows.find((f) => f.flowName === name);
  const sigById = new Map(analysis.signatures.map((s) => [s.id, s]));

  for (const [name, exp] of Object.entries(gt.flows)) {
    const flow = flowByName(name);
    for (const s of sessionsList(gt.sessions)) {
      const e = flow?.executions.find((x) => x.session === s);
      add("execution outcome", `${name} session ${s}`, String(s) in exp.failures ? "failed" : "passed", e?.outcome ?? "missing");
      add("recovered on retry", `${name} session ${s}`, (exp.recoveredOnRetry ?? []).includes(s), e?.recoveredOnRetry ?? "missing");
      const label = exp.failures[String(s)];
      if (label !== undefined) {
        const want = gt.failingSteps[`${name}/${label}`]!;
        const sig = e?.signature ? sigById.get(e.signature) : undefined;
        add("failing step", `${name} session ${s}`, [want.commandType, want.target], sig ? [sig.commandType, sig.target] : "missing");
        add("failure class", `${name} session ${s}`, want.class, sig?.class ?? "missing");
      }
    }
    add("flow health", name, exp.health[variant], flow?.health ?? "missing");
    add("definition change", name, exp.definitionChangedAt ?? [], flow?.definitionChanges.map((c) => c.session) ?? "missing");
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
      add("hotspot", `${name} step ${h.step}`, [h.reached, h.failed], found ? [found.reached, found.failed] : "missing");
    }
  }
  return checks;
}

export function accuracyTable(all: Check[]): string {
  const rows = CATEGORIES.map((c) => {
    const list = all.filter((x) => x.category === c);
    const ok = list.filter((x) => x.ok).length;
    const pct = list.length === 0 ? "n/a" : `${((ok / list.length) * 100).toFixed(1)}%`;
    return `| ${c} | ${list.length} | ${ok} | ${pct} |`;
  });
  const total = all.filter((x) => x.ok).length;
  return [
    "| Check | Expected | Matched | Accuracy |",
    "|-------|---------:|--------:|---------:|",
    ...rows,
    `| **all** | **${all.length}** | **${total}** | **${((total / all.length) * 100).toFixed(1)}%** |`,
  ].join("\n");
}

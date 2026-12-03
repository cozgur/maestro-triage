// Terminal summary. Plain text; colour only when asked (a TTY without NO_COLOR).
import type { ReportView, StripCell } from "./view.ts";

const MAX_SIGNATURES = 10;

/** Artifact-derived text must not drive the terminal: control characters (ESC etc.) become "?". */
export function safe(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "?");
}

const MAX_FLOWS = 15;

export function renderTerminal(v: ReportView, colour: boolean): string {
  const c = (code: string, s: string): string => (colour ? `\u001b[${code}m${s}\u001b[0m` : s);
  const bold = (s: string): string => c("1", s);
  const dim = (s: string): string => c("2", s);
  const red = (s: string): string => c("31", s);
  const green = (s: string): string => c("32", s);
  const yellow = (s: string): string => c("33", s);
  const cell = (x: StripCell): string => (x === "failed" ? red("✗") : x === "recovered" ? yellow("↻") : green("✓"));
  const out: string[] = [];
  const s = v.summary;

  out.push(bold(`maestro-triage ${v.tool.version}`) + dim(`  ${v.inputs.map(safe).join(", ")}${v.platformFilter ? `  (platform: ${v.platformFilter})` : ""}`));
  out.push("");
  if (s.sessions === 0) {
    out.push("No Maestro sessions with per-flow output (manifest.json) were found.");
    for (const n of v.notices) out.push(`  ${safe(n)}`);
    return out.join("\n") + "\n";
  }
  out.push(
    `${bold(String(s.sessions))} sessions · ${bold(String(s.executions))} flow runs · ${green(`${s.passed} passed`)} · ${red(`${s.failed} failed`)}` +
      ` · ${s.recoveredOnRetry} recovered on retry · ${s.warnedSteps} warned steps`,
  );
  out.push(`${s.flows} flows · ${s.flaky} flaky · ${s.mixedOutcomes} with mixed outcomes · ${s.signatures} failure signatures`);
  if (s.topShareText) out.push(dim(s.topShareText + "."));

  if (v.signatures.length > 0) {
    out.push("", bold("Recurring failure signatures") + dim(" (a shared signature is not a shared root cause)"));
    for (const sig of v.signatures.slice(0, MAX_SIGNATURES)) {
      const classes = sig.classes.map((x) => (sig.classes.length > 1 ? `${x.class} ×${x.count}` : x.class)).join(", ");
      out.push(`${String(sig.rank).padStart(2)}. ${red(`${sig.count}×`)} ${bold(`${safe(sig.command)} ${safe(sig.target)}`)}  ${dim(`${sig.sharePercent}% of failures`)}`);
      out.push(`    ${safe(sig.message)}`);
      out.push(dim(`    ${sig.countText} · ${classes} · ${sig.statusText}`));
      out.push(dim(`    flows: ${sig.flows.map(safe).join(", ")} · sessions ${sig.sessions.join(", ")}`));
      out.push(dim(`    evidence: ${safe(sig.evidence.flowFolder)} step ${sig.evidence.step}${sig.evidence.screenshot ? ` · ${safe(sig.evidence.screenshot)}` : ""}`));
    }
    if (v.signatures.length > MAX_SIGNATURES) out.push(dim(`    … ${v.signatures.length - MAX_SIGNATURES} more in the HTML or JSON report`));
  }

  out.push("", bold("Flow stability") + dim(` (last ${10} runs, oldest first: ✓ passed ✗ failed ↻ recovered on retry; matched by name and file name)`));
  const width = Math.min(32, Math.max(...v.flows.map((f) => f.displayName.length)));
  for (const f of v.flows.slice(0, MAX_FLOWS)) {
    const label = f.health === "flaky" ? red("flaky flow") : f.health === "mixed-outcomes" ? yellow(f.healthText) : dim(f.healthText);
    const platform = v.platforms.length > 1 ? dim(` [${f.platform}]`) : "";
    out.push(`  ${f.strip.map((x) => cell(x.cell)).join("")}${" ".repeat(Math.max(0, 10 - f.strip.length))}  ${safe(f.displayName).padEnd(width)}${platform}  ${label}`);
    if (f.health !== "consistent") out.push(dim(`  ${" ".repeat(10)}  ${safe(f.healthEvidence)}`));
    if (f.recoveredText) out.push(dim(`  ${" ".repeat(10)}  ${f.recoveredText}`));
    for (const ch of f.definitionChanges) out.push(dim(`  ${" ".repeat(10)}  ${ch}`));
  }
  if (v.flows.length > MAX_FLOWS) out.push(dim(`  … ${v.flows.length - MAX_FLOWS} more flows in the HTML or JSON report`));

  const hot = v.flows.flatMap((f) => f.hotspots.map((h) => ({ flow: f.displayName, ...h }))).sort((a, b) => b.ratePercent - a.ratePercent || b.failed - a.failed);
  if (hot.length > 0) {
    out.push("", bold("Step hotspots") + dim(" (failed / runs that reached the step)"));
    const cut = (t: string): string => (t.length > 90 ? `${t.slice(0, 89)}…` : t);
    for (const h of hot.slice(0, 8)) out.push(`  ${String(h.ratePercent).padStart(5)}%  ${h.failed}/${h.reached}  ${safe(h.flow)}: ${cut(safe(h.step))}`);
  }

  if (v.ambiguous.length > 0) {
    out.push("", yellow(`${v.ambiguous.length} flow runs have an ambiguous identity (same name and file name in one session); shown per session only, not aggregated.`));
  }
  if (v.notices.length > 0) {
    out.push("", bold("Notes"));
    for (const n of v.notices) out.push(`  ${safe(n)}`);
  }
  return out.join("\n") + "\n";
}

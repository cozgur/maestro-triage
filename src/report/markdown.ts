// Markdown summary for $GITHUB_STEP_SUMMARY and pull request comments.
// Artifact-derived text is escaped: Markdown and inline HTML characters are
// backslash-escaped or turned into entities, so a flow name or message can
// neither inject links, images or HTML nor break the tables.
import type { ReportView } from "./view.ts";

const TOP_SIGNATURES = 10;
const TOP_FLOWS = 15;
const TOP_HOTSPOTS = 10;

export function md(text: string): string {
  return text
    .replace(/[\\`*_{}[\]()#+!|~>-]/g, (c) => `\\${c}`)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/\r?\n/g, " ");
}

export function renderMarkdown(v: ReportView): string {
  const r = v.range;
  const out: string[] = [];
  out.push(`### maestro-triage`);
  out.push("");
  out.push(`${md(r.text ?? "no sessions")} · ${r.sessions} ${r.sessions === 1 ? "session" : "sessions"} · ${r.runs} ${r.runs === 1 ? "run" : "runs"}${v.platforms.length ? ` · ${v.platforms.join(", ")}` : ""}`);
  if (r.sessions === 0) {
    out.push("", "No Maestro sessions with per-flow output were found.");
    return out.join("\n") + "\n";
  }
  if (v.lead) out.push("", `**${md(v.lead)}**`);
  out.push("", [...v.tiles.map((t) => `${md(t.value)} ${md(t.label)}`), ...(v.minor ? [md(v.minor)] : [])].join(" · "));
  if (r.retentionWarning) out.push("", `> ${md(r.retentionWarning)}`);

  if (v.signatures.length > 0) {
    out.push("", "#### Failure signatures", "", "A shared signature is not a shared root cause.", "");
    out.push("| # | Count | Share | Command and target | Class | Status | Flows |", "|--:|--:|--:|---|---|---|---|");
    for (const s of v.signatures.slice(0, TOP_SIGNATURES)) {
      out.push(
        `| ${s.rank} | ${s.count} | ${s.sharePercent}% | ${md(`${s.command} ${s.target}`)} | ${md(s.classes.map((c) => c.class).join(", "))} | ${md(s.statusLabel)} | ${md(s.flows.join(", "))} |`,
      );
    }
    if (v.signatures.length > TOP_SIGNATURES) out.push("", `${v.signatures.length - TOP_SIGNATURES} more in the HTML report.`);
  }

  const unstable = v.flows.filter((f) => f.rank < 6);
  if (unstable.length > 0) {
    out.push("", "#### Flows", "", "Last runs, oldest first: ✓ passed ✗ failed ↻ recovered on retry. Matched by name and file name.", "");
    out.push("| Flow | Platform | Last runs | Health |", "|---|---|---|---|");
    const glyph = { passed: "✓", failed: "✗", recovered: "↻" } as const;
    for (const f of unstable.slice(0, TOP_FLOWS)) {
      out.push(`| ${md(f.displayName)} | ${md(f.platform)} | ${f.recent.map((c) => glyph[c]).join("")} | ${md(f.label)} |`);
    }
    if (unstable.length > TOP_FLOWS) out.push("", `${unstable.length - TOP_FLOWS} more in the HTML report.`);
  }
  const passing = v.flows.filter((f) => f.rank === 6).length;
  if (passing > 0) out.push("", `${passing} ${passing === 1 ? "flow" : "flows"} passed every run.`);

  if (v.hotspots.length > 0) {
    out.push("", "#### Step hotspots", "", "| Rate | Failed / reached | Flow | Step |", "|--:|--:|---|---|");
    for (const h of v.hotspots.slice(0, TOP_HOTSPOTS)) {
      out.push(`| ${h.ratePercent}% | ${h.failed} / ${h.reached} | ${md(h.flow)} | ${md(`${h.command} ${h.target}`)} |`);
    }
  }
  if (v.notices.length > 0) out.push("", `${v.notices.length} ${v.notices.length === 1 ? "note" : "notes"}: see the HTML report or run with --verbose.`);
  out.push("", `<sub>maestro-triage ${md(v.tool.version)}. Not affiliated with mobile.dev.</sub>`);
  return out.join("\n") + "\n";
}

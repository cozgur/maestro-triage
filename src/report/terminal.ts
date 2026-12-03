// Terminal summary: about 30 lines by default. Colour only when asked (a TTY
// without NO_COLOR). Artifact-derived text never reaches the terminal raw.
import type { ReportView, RunCell } from "./view.ts";

const TOP_SIGNATURES = 5;
const TOP_FLOWS = 8;
const TOP_HOTSPOTS = 5;

/** Artifact-derived text must not drive the terminal: control characters (ESC etc.) become "?". */
export function safe(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "?");
}

/** [1,2,3,5,7,8] → "1–3, 5, 7–8". */
export function ranges(list: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < list.length; i++) {
    let j = i;
    while (j + 1 < list.length && list[j + 1] === list[j]! + 1) j++;
    out.push(j > i ? `${list[i]}–${list[j]}` : String(list[i]));
    i = j;
  }
  return out.join(", ");
}

const count = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;

export interface TerminalOptions {
  colour: boolean;
  verbose: boolean;
}

export function renderTerminal(v: ReportView, o: TerminalOptions): string {
  const c = (code: string, s: string): string => (o.colour ? `\u001b[${code}m${s}\u001b[0m` : s);
  const bold = (s: string): string => c("1", s);
  const dim = (s: string): string => c("2", s);
  const red = (s: string): string => c("31", s);
  const green = (s: string): string => c("32", s);
  const yellow = (s: string): string => c("33", s);
  const glyph = (x: RunCell): string => (x === "failed" ? red("✗") : x === "recovered" ? yellow("↻") : x === "passed" ? green("✓") : " ");
  const cut = (t: string, n: number): string => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
  const out: string[] = [];
  const r = v.range;

  const range = r.text ?? "";
  out.push(
    `${bold(`maestro-triage ${v.tool.version}`)}${range ? ` · ${range}` : ""} · ${count(r.sessions, "session")} · ${count(r.runs, "run")}` +
      (v.platforms.length > 0 ? ` · ${v.platforms.join(", ")}` : "") +
      (v.platformFilter ? dim(` (only ${v.platformFilter})`) : ""),
  );
  if (o.verbose) out.push(dim(`input: ${v.inputs.map(safe).join(", ")}`));
  if (r.sessions === 0) {
    out.push("No Maestro sessions with per-flow output (manifest.json) were found.");
    for (const n of v.notices) out.push(`  ${safe(n)}`);
    return out.join("\n") + "\n";
  }
  if (v.lead) out.push(bold(v.lead));
  out.push(
    [
      ...v.tiles
        .filter((t) => !t.label.startsWith("flow run"))
        .map((t) => (t.tone === "red" ? red(`${t.value} ${t.label}`) : t.tone === "amber" ? yellow(`${t.value} ${t.label}`) : `${t.value} ${t.label}`)),
      ...(v.minor ? [v.minor] : []),
    ].join(" · "),
  );
  if (r.retentionWarning) out.push(yellow(r.retentionWarning));

  if (v.signatures.length > 0) {
    out.push("", bold("Failure signatures") + dim(" (a shared signature is not a shared root cause)"));
    for (const s of v.signatures.slice(0, TOP_SIGNATURES)) {
      const head = `${String(s.rank).padStart(2)}  ${String(s.count).padStart(3)}×  ${`${s.sharePercent}%`.padStart(5)}  ${safe(s.command)} ${safe(s.target)}`;
      out.push(s.active ? head : dim(head));
      const classes = s.classes.map((x) => (s.classes.length > 1 ? `${x.class} ×${x.count}` : x.class)).join(", ");
      const flows = s.flows.length === 1 ? safe(s.flows[0]!) : `${s.flows.length} flows`;
      const second = [classes, s.statusLabel, flows, `${s.sessions.length === 1 ? "session" : "sessions"} ${ranges(s.sessions)}`, ...(s.message ? [safe(s.message)] : [])].join(" · ");
      out.push(dim(`                  ${cut(second, 100)}`));
      if (o.verbose) {
        const e = s.evidence;
        out.push(dim(`                  evidence: ${safe(e.flowFolder)} step ${e.step}${e.screenshot ? ` · ${safe(e.screenshot)}` : ""}`));
      }
    }
    if (v.signatures.length > TOP_SIGNATURES) out.push(dim(`    + ${v.signatures.length - TOP_SIGNATURES} more in the HTML report`));
  }

  const unstable = v.flows.filter((f) => f.rank < 6);
  const passing = v.flows.length - unstable.length;
  if (unstable.length > 0) {
    out.push("", bold("Flows") + dim(" (last 10 runs, oldest first: ✓ passed ✗ failed ↻ recovered on retry; matched by name and file name)"));
    const shown = o.verbose ? unstable : unstable.slice(0, TOP_FLOWS);
    const width = Math.min(28, Math.max(...shown.map((f) => f.displayName.length)));
    for (const f of shown) {
      const strip = f.recent.map(glyph).join("") + " ".repeat(Math.max(0, 10 - f.recent.length));
      const label = f.tone === "red" ? red(f.label) : f.tone === "amber" ? yellow(f.label) : dim(f.label);
      const extra = [
        v.platforms.length > 1 ? f.platform : null,
        f.recovered > 0 ? `recovered on retry ${f.recovered}×` : null,
        f.definitionChanges.length > 0 ? "definition changed" : null,
      ].filter((x): x is string => x !== null);
      out.push(`  ${strip}  ${cut(safe(f.displayName), 28).padEnd(width)}  ${label}${extra.length ? dim(` · ${extra.join(" · ")}`) : ""}`);
      if (o.verbose) out.push(dim(`              ${safe(f.detail)}`));
    }
    const rest = [
      shown.length < unstable.length ? `+ ${unstable.length - shown.length} more in the HTML report` : null,
      passing > 0 ? `${passing} ${passing === 1 ? "flow" : "flows"} passed every run` : null,
    ].filter((x): x is string => x !== null);
    if (rest.length > 0) out.push(dim(`    ${rest.join(" · ")}`));
  } else if (passing > 0) {
    out.push("", dim(passing === 1 ? "The flow passed every run." : `All ${passing} flows passed every run.`));
  }

  if (v.hotspots.length > 0) {
    out.push("", bold("Step hotspots") + dim(" (failed / runs that reached the step)"));
    for (const h of v.hotspots.slice(0, TOP_HOTSPOTS)) {
      out.push(`  ${`${h.ratePercent}%`.padStart(6)}  ${`${h.failed}/${h.reached}`.padStart(5)}  ${cut(`${safe(h.flow)} · ${safe(h.command)} ${safe(h.target)}`, 90)}`);
    }
  }

  if (v.ambiguous.length > 0) {
    out.push(yellow(`${v.ambiguous.length} runs have an ambiguous identity (same name and file name in one session): shown in the HTML report per session only.`));
  }
  if (o.verbose && v.notices.length + v.details.length > 0) {
    out.push("", bold("Notes"));
    for (const n of [...v.notices, ...v.details]) out.push(`  ${safe(n)}`);
  } else if (v.notices.length > 0) {
    out.push(dim(`${v.notices.length === 1 ? "1 note" : `${v.notices.length} notes`} (incomplete sessions, skipped folders): --verbose or the HTML report.`));
  }
  return out.join("\n") + "\n";
}

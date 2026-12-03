// One self-contained HTML file. No JavaScript: a Content-Security-Policy
// allows only inline styles and data: images. Every artifact-derived string
// is escaped. Screenshots are embedded as data URIs (size-limited) unless
// --no-screenshots; the platform filter is CSS-only. Layout (docs/brief.md):
// summary, failure signatures, flow stability, step hotspots, evidence.
import { readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import type { EvidenceView, FlowView, GridSession, PresenceCell, ReportView, RunCell, SignatureView } from "./view.ts";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
/** Total budget for embedded screenshots; later ones are left out (their paths stay). */
const MAX_TOTAL_IMAGE_BYTES = 24 * 1024 * 1024;
const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"'`]/g, (ch) => `&#${ch.charCodeAt(0)};`);
}
const e = escapeHtml;

function image(roots: readonly string[], root: number, path: string | null, budget: { left: number }): string | null {
  if (path === null) return null;
  const mime = MIME[extname(path).toLowerCase()];
  const base = roots[root];
  if (!mime || base === undefined) return null;
  try {
    const file = join(base, path); // path is root-relative and was path-checked at ingestion
    const size = statSync(file).size;
    if (size > MAX_IMAGE_BYTES || size > budget.left) return null;
    budget.left -= size;
    return `data:${mime};base64,${readFileSync(file).toString("base64")}`;
  } catch {
    return null;
  }
}

const CSS = `
:root{--fg:#1d1d1f;--muted:#6e6e73;--faint:#c7c7cc;--line:#e5e5ea;--bg:#fff;--card:#f6f6f8;--bar:#8e8e93;--red:#c62828;--green:#2e7d32;--amber:#a15c00}
@media (prefers-color-scheme:dark){:root{--fg:#f2f2f7;--muted:#a1a1a6;--faint:#48484a;--line:#38383a;--bg:#1c1c1e;--card:#242426;--bar:#8e8e93;--red:#ff6b6b;--green:#5fd068;--amber:#f0b44c}}
*{box-sizing:border-box}html,body{overflow-x:hidden}
body{margin:0;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:1080px;margin:0 auto;padding:20px 16px 32px}
h1{font-size:18px;margin:0}h2{font-size:16px;margin:28px 0 6px}
.muted{color:var(--muted)}.small{font-size:12px}
code{font:12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}
.lead{font-size:24px;font-weight:650;line-height:1.25;margin:14px 0 12px}
.tiles{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}
.tile{background:var(--card);border-radius:8px;padding:8px 14px;min-width:96px}.tile b{display:block;font-size:20px}.tile.red b{color:var(--red)}.tile.amber b{color:var(--amber)}
.note{margin:4px 0}.warn{color:var(--amber)}
.filter label{margin-right:12px;cursor:pointer}
body:has(#pf-android:checked) .p-ios:not(.p-android),body:has(#pf-ios:checked) .p-android:not(.p-ios){display:none}
.cells{display:inline-grid;grid-auto-flow:column;grid-auto-columns:16px;gap:2px;white-space:nowrap;vertical-align:middle}
.cells span{width:16px;height:16px;border-radius:3px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1}
.cells .b{position:relative}.cells .b::before{content:"";position:absolute;left:-2px;top:-2px;bottom:-2px;width:2px;background:var(--fg)}
.c-passed{color:var(--green);background:color-mix(in srgb,var(--green) 14%,transparent)}
.c-failed{color:#fff;background:var(--red)}
.c-recovered{color:var(--amber);background:color-mix(in srgb,var(--amber) 16%,transparent)}
.c-not-run,.c-not-run-p{background:var(--card)}
.c-seen{color:#fff;background:var(--red)}.c-absent{color:var(--muted);background:var(--card)}
.head span{background:none;color:var(--muted);font-size:9px;height:12px}
.builds{display:inline-grid;grid-auto-flow:column;gap:2px;font-size:10px;color:var(--muted);vertical-align:bottom}
.builds span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border-left:2px solid var(--fg);padding-left:3px}
.sig .main,.hot>div,.ev figcaption,.flow .name,.note{overflow-wrap:anywhere;min-width:0}
.sig{display:grid;grid-template-columns:24px 44px 96px minmax(0,1fr) auto;gap:10px;align-items:center;padding:7px 0;border-top:1px solid var(--line)}
.sig.inactive{opacity:.55}.rank{color:var(--muted);text-align:right}.count{font-weight:600;text-align:right}
.share{font-size:12px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}.share i{display:block;height:6px;border-radius:3px;background:var(--bar);margin-bottom:2px}
.colhead{font-size:11px;color:var(--muted);white-space:nowrap}
.tag{display:inline-block;border:1px solid var(--line);border-radius:9px;padding:0 6px;font-size:11px;margin-right:3px;color:var(--muted)}
.tag.red{color:var(--red);border-color:var(--red)}.tag.amber{color:var(--amber);border-color:var(--amber)}
.flow{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1.1fr);gap:12px;align-items:center;padding:6px 0;border-top:1px solid var(--line)}
.flow .name b{overflow-wrap:anywhere}
.hot{display:grid;grid-template-columns:minmax(0,1fr) 64px 70px;gap:10px;padding:6px 0;border-top:1px solid var(--line);align-items:center}
.hot .rate{font-variant-numeric:tabular-nums;text-align:right}
.ev{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px}
.ev figure{margin:0;background:var(--card);border-radius:8px;padding:8px;display:flex;gap:8px;align-items:flex-start}
.ev img{width:140px;height:180px;flex:none;object-fit:cover;object-position:top;border:1px solid var(--line);border-radius:4px;cursor:zoom-in}
.zoom{position:absolute;opacity:0;pointer-events:none}.ev label{flex:none;display:block}
.zoom:checked+label{position:fixed;inset:0;z-index:10;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;cursor:zoom-out}
.zoom:checked+label img{width:auto;height:auto;max-width:92vw;max-height:92vh;object-fit:contain;cursor:zoom-out}
.zoom:focus-visible+label img{outline:2px solid var(--fg);outline-offset:2px}
.ev figcaption{font-size:12px;min-width:0}
details summary{cursor:pointer}a{color:inherit}
footer{border-top:1px solid var(--line);margin-top:28px;padding-top:10px}
dl{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:4px 24px}dl div{break-inside:avoid}dt{font-weight:600}dd{margin:0;color:var(--muted)}
@media (max-width:720px){
 .lead{font-size:20px}
 .sig{grid-template-columns:24px 40px minmax(0,1fr)}.sig .share{grid-column:3}.sig .main{grid-column:1/-1}.sig .presence{grid-column:1/-1}
 .flow{grid-template-columns:minmax(0,1fr)}
 .hot{grid-template-columns:minmax(0,1fr) 56px 56px}
}
`;

const RUN_GLYPH: Record<RunCell, string> = { passed: "✓", failed: "✗", recovered: "↻", "not-run": "" };
const RUN_TEXT: Record<RunCell, string> = { passed: "passed", failed: "failed", recovered: "passed after a retry recovered", "not-run": "did not run" };
const PRESENCE_GLYPH: Record<PresenceCell, string> = { seen: "●", absent: "○", "not-run": "" };
const PRESENCE_TEXT: Record<PresenceCell, string> = { seen: "seen", absent: "not seen (the flow ran)", "not-run": "the flow did not run" };

function sessionTitle(g: GridSession): string {
  return `session ${g.index} · ${g.label}${g.buildId ? ` · build ${g.buildId}` : ""}`;
}

function runCells(grid: GridSession[], cells: RunCell[]): string {
  return `<span class="cells">${cells
    .map((c, i) => `<span class="c-${c}${grid[i]!.buildBoundary ? " b" : ""}" title="${e(`${sessionTitle(grid[i]!)}: ${RUN_TEXT[c]}`)}">${RUN_GLYPH[c]}</span>`)
    .join("")}</span>`;
}

function presenceCells(grid: GridSession[], cells: PresenceCell[]): string {
  return `<span class="cells">${cells
    .map(
      (c, i) =>
        `<span class="c-${c === "not-run" ? "not-run-p" : c}${grid[i]!.buildBoundary ? " b" : ""}" title="${e(`${sessionTitle(grid[i]!)}: ${PRESENCE_TEXT[c]}`)}">${PRESENCE_GLYPH[c]}</span>`,
    )
    .join("")}</span>`;
}

/** Session numbers, and build names above the columns where a build starts. */
function gridHead(grid: GridSession[]): string {
  const numbers = `<span class="cells head">${grid.map((g) => `<span title="${e(sessionTitle(g))}">${g.index}</span>`).join("")}</span>`;
  if (!grid.some((g) => g.buildId !== null)) return numbers;
  const segments: { build: string; short: string; span: number }[] = [];
  for (const g of grid) {
    const last = segments[segments.length - 1];
    if (last && last.build === (g.buildId ?? "")) last.span++;
    else segments.push({ build: g.buildId ?? "", short: g.buildShort ?? "", span: 1 });
  }
  const builds = `<span class="builds" style="grid-template-columns:${segments.map((s) => `${s.span * 16 + (s.span - 1) * 2}px`).join(" ")}">${segments
    // A label only where it fits (about 6 px per character); the full id is always in the title.
    .map((s) => `<span title="build ${e(s.build)}">${s.short.length * 6 <= s.span * 18 - 6 ? e(s.short) : ""}</span>`)
    .join("")}</span>`;
  return `${builds}<br>${numbers}`;
}

function signatureRow(s: SignatureView, grid: GridSession[], maxShare: number): string {
  const platformClass = s.platforms.map((p) => `p-${e(p)}`).join(" ");
  const classes = s.classes.map((c) => `<span class="tag">${e(c.class)}${s.classes.length > 1 ? ` ×${c.count}` : ""}</span>`).join("");
  const flows = s.flows.length === 1 ? e(s.flows[0]!) : `${s.flows.length} flows`;
  return `<div class="sig ${platformClass}${s.active ? "" : " inactive"}" title="${e(s.countText)}">
<span class="rank">${s.rank}</span><span class="count">${s.count}×</span>
<span class="share" title="${e(`${s.sharePercent}% of failures`)}"><i style="width:${Math.max(4, Math.round((s.sharePercent / maxShare) * 100))}%"></i>${s.sharePercent}%</span>
<div class="main"><code>${e(s.command)}</code> ${e(s.target)}${s.message ? `<div class="small muted"><code>${e(s.message)}</code></div>` : ""}
<div class="small">${classes}<span class="tag" title="${e(s.statusTitle)}">${e(s.statusLabel)}</span><span class="muted">${flows}</span> · <a href="#ev-${e(s.id)}">evidence</a></div></div>
<div class="presence">${presenceCells(grid, s.presence)}</div>
</div>`;
}

function flowRow(f: FlowView, grid: GridSession[]): string {
  const cls = f.tone === "none" ? "" : f.tone;
  const notes = [
    f.recovered > 0 ? `recovered on retry in ${f.recovered} of ${f.runs} runs (inferred)` : null,
    ...f.definitionChanges,
    f.warnings > 0 ? `${f.warnings} warned step(s)` : null,
  ].filter((x): x is string => x !== null);
  return `<div class="flow p-${e(f.platform)}">
<div class="name"><b>${e(f.displayName)}</b><div class="small muted">${e(f.platform)}${f.suiteLabel ? ` · ${e(f.suiteLabel)}` : ""}</div></div>
<div>${runCells(grid, f.cells)}</div>
<div title="${e(f.detail)}"><span class="tag ${cls}">${e(f.label)}</span>${f.detailShort ? `<span class="small muted">${e(f.detailShort)}</span>` : ""}${notes
    .map((n) => `<div class="small muted">${e(n)}</div>`)
    .join("")}</div>
</div>`;
}

function evidenceCard(ev: EvidenceView, s: SignatureView, roots: readonly string[], budget: { left: number }): string {
  const img = image(roots, ev.root, ev.screenshot, budget);
  const files = [ev.screenshot, ev.hierarchy, ...ev.logs].filter((x): x is string => x !== null);
  return `<figure id="ev-${e(ev.signatureId)}" class="${s.platforms.map((p) => `p-${e(p)}`).join(" ")}">
${img ? `<input type="checkbox" class="zoom" id="zoom-${e(ev.signatureId)}" aria-label="Enlarge the screenshot of signature ${ev.rank}"><label for="zoom-${e(ev.signatureId)}" title="Click to enlarge, click again to close"><img alt="Screenshot of the failing step of signature ${ev.rank}" src="${img}"></label>` : ""}
<figcaption><b>${ev.rank}.</b> <code>${e(ev.command)}</code> ${e(ev.target)}<br><span class="muted">session ${e(ev.session)} · step ${ev.step}</span>
${files.length > 0 ? `<details><summary class="muted">files</summary><code>${e(ev.flowFolder)}</code><ul>${files.map((f) => `<li><code>${e(f)}</code></li>`).join("")}</ul></details>` : ""}
</figcaption></figure>`;
}

export function renderHtml(v: ReportView, roots: readonly string[]): string {
  const r = v.range;
  const range = r.text ?? "no sessions";
  const platforms = v.platforms.map((p) => (p === "ios" ? "iOS" : p === "android" ? "Android" : p)).join(", ");
  const filter =
    v.platforms.length > 1
      ? `<p class="filter small">Show: <label><input type="radio" name="pf" id="pf-all" checked> all</label><label><input type="radio" name="pf" id="pf-android"> Android</label><label><input type="radio" name="pf" id="pf-ios"> iOS</label><span class="muted">(the numbers above cover all platforms; use <code>--platform</code> for per-platform numbers)</span></p>`
      : "";
  const maxShare = Math.max(1, ...v.signatures.map((s) => s.sharePercent));
  const unstable = v.flows.filter((f) => f.rank < 6);
  const passing = v.flows.filter((f) => f.rank === 6);
  const sigById = new Map(v.signatures.map((s) => [s.id, s]));
  const budget = { left: MAX_TOTAL_IMAGE_BYTES };
  const gridNote = `<p class="small muted">Last ${v.grid.length} sessions, oldest first. ✓ passed · ✗ failed · ↻ passed after a retry recovered · empty: did not run. A line marks a build change. Flows are matched across sessions by name and file name.</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<title>maestro-triage report</title>
<style>${CSS}</style>
</head>
<body>
<main>
<header>
<h1>maestro-triage report</h1>
<p class="note muted">${e(range)} · ${r.sessions} ${r.sessions === 1 ? "session" : "sessions"} · ${r.runs} ${r.runs === 1 ? "flow run" : "flow runs"}${platforms ? ` · ${e(platforms)}` : ""}${v.platformFilter ? ` · only ${e(v.platformFilter)}` : ""}</p>
${v.lead ? `<p class="lead">${e(v.lead)}</p>` : ""}
<div class="tiles">${v.tiles.map((t) => `<div class="tile${t.tone === "none" ? "" : ` ${t.tone}`}"><b>${e(t.value)}</b><span class="small muted">${e(t.label)}</span></div>`).join("")}</div>
${v.minor ? `<p class="note small muted">${e(v.minor)}</p>` : ""}
${r.retentionWarning ? `<p class="note small warn">${e(r.retentionWarning)}</p>` : ""}
<p class="note small">Before sharing: screenshots may show personal data; <code>--no-screenshots</code> and <code>--no-logs</code> leave them and log paths out.</p>
${filter}
</header>

<h2>Failure signatures</h2>
<p class="small muted">Ranked by count, inactive ones last. A signature is the failing command, its target and the normalized message; a shared signature is not a shared root cause. Per session: ● seen · ○ not seen · empty: the flow did not run.</p>
${v.signatures.length === 0 ? "<p>No failures.</p>" : `<div class="sig" style="border-top:0;align-items:end"><span></span><span class="colhead count">count</span><span class="colhead share">share of failures</span><span></span><div class="presence">${gridHead(v.grid)}</div></div>\n${v.signatures.map((s) => signatureRow(s, v.grid, maxShare)).join("\n")}`}

<h2>Flow stability</h2>
${gridNote}
<div class="flow" style="border-top:0"><span></span><div>${gridHead(v.grid)}</div><span></span></div>
${unstable.map((f) => flowRow(f, v.grid)).join("\n")}
${passing.length > 0 ? `<details><summary class="small">${passing.length} ${passing.length === 1 ? "flow" : "flows"} passed every run</summary>\n${passing.map((f) => flowRow(f, v.grid)).join("\n")}\n</details>` : ""}

<h2>Step hotspots</h2>
<p class="small muted">Failure rate per step among the runs that reached it. The target is what the failing runs acted on; the step as written in the flow is in the tooltip.</p>
${
  v.hotspots.length === 0
    ? "<p>No failing steps.</p>"
    : v.hotspots
        .map(
          (h) => `<div class="hot p-${e(h.platform)}"><div title="${e(`as written: ${h.command} ${h.definition}`)}"><b>${e(h.flow)}</b> · <code>${e(h.command)}</code> ${e(h.target)}</div><span class="rate">${h.failed} / ${h.reached}</span><span class="rate">${h.ratePercent}%</span></div>`,
        )
        .join("\n")
}

${
  v.evidence.length > 0
    ? `<h2>Evidence</h2><p class="small muted">Latest occurrence of each signature. Paths are relative to the input folder.</p>\n<div class="ev">${v.evidence
        .map((ev) => evidenceCard(ev, sigById.get(ev.signatureId)!, roots, budget))
        .join("\n")}</div>`
    : ""
}
${
  v.ambiguous.length > 0
    ? `<h2>Ambiguous identities</h2><p class="small">These runs share a name and file name with another flow in the same session, so they are shown per session and not aggregated.</p><ul class="small">${v.ambiguous
        .map((a) => `<li>${e(a.flow)} · session ${a.session}: <code>${e(a.folder)}</code> ${e(a.outcome)}</li>`)
        .join("")}</ul>`
    : ""
}
${v.notices.length + v.details.length > 0 ? `<h2>Notes</h2>${v.notices.length > 0 ? `<ul class="small">${v.notices.map((n) => `<li>${e(n)}</li>`).join("")}</ul>` : ""}${
  v.details.length > 0
    ? `<details class="small"><summary>${v.details.length} tolerated ${v.details.length === 1 ? "oddity" : "oddities"} (no result changes)</summary><ul>${v.details.map((n) => `<li>${e(n)}</li>`).join("")}</ul></details>`
    : ""
}` : ""}

<h2>Terms</h2>
<dl class="small">${v.terms.map((t) => `<div><dt>${e(t.term)}</dt><dd>${e(t.meaning)}</dd></div>`).join("")}</dl>
<footer class="small muted">maestro-triage ${e(v.tool.version)} · ${v.inputs.map((i) => `<code>${e(i)}</code>`).join(", ")}<br>Not affiliated with mobile.dev. Maestro is a product of mobile.dev.</footer>
</main>
</body>
</html>
`;
}

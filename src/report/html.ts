// One self-contained HTML file. No JavaScript: a Content-Security-Policy
// allows only inline styles and data: images. Every artifact-derived string
// is escaped. Screenshots are embedded as data URIs (size-limited) unless
// --no-screenshots; the platform filter is CSS-only.
import { readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import type { ReportView, SignatureView, StripCell } from "./view.ts";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"'`]/g, (ch) => `&#${ch.charCodeAt(0)};`);
}
const e = escapeHtml;

function image(roots: readonly string[], root: number, path: string | null): string | null {
  if (path === null) return null;
  const mime = MIME[extname(path).toLowerCase()];
  const base = roots[root];
  if (!mime || base === undefined) return null;
  try {
    const file = join(base, path); // path is root-relative and was path-checked at ingestion
    if (statSync(file).size > MAX_IMAGE_BYTES) return null;
    return `data:${mime};base64,${readFileSync(file).toString("base64")}`;
  } catch {
    return null;
  }
}

const CSS = `
:root{--fg:#1d1d1f;--muted:#6e6e73;--line:#e5e5ea;--bg:#fff;--card:#f9f9fb;--red:#c62828;--green:#2e7d32;--amber:#b26a00}
@media (prefers-color-scheme:dark){:root{--fg:#f2f2f7;--muted:#a1a1a6;--line:#3a3a3c;--bg:#1c1c1e;--card:#242426;--red:#ff6b6b;--green:#5fd068;--amber:#f0b44c}}
*{box-sizing:border-box}body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:1100px;margin:0 auto;padding:24px}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:32px 0 8px}
.muted{color:var(--muted)}.small{font-size:12px}code{font:12px ui-monospace,SFMono-Regular,Menlo,monospace;word-break:break-all}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:16px 0}
.stat{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 12px}.stat b{display:block;font-size:22px}
.sig{border:1px solid var(--line);border-radius:8px;padding:10px 14px;margin:8px 0;background:var(--card);display:grid;grid-template-columns:1fr auto;gap:12px}
.sig h3{margin:0;font-size:14px}.sig .msg{margin:4px 0}.share{font-size:20px;font-weight:600;color:var(--red);text-align:right}
.ev{border-top:1px solid var(--line);padding:12px 0;display:grid;grid-template-columns:1fr auto;gap:16px}.ev img{max-width:220px;max-height:440px;border:1px solid var(--line);border-radius:6px;display:block}a{color:inherit}
.tag{display:inline-block;border:1px solid var(--line);border-radius:10px;padding:0 7px;font-size:12px;margin-right:4px}
.flaky{color:var(--red);border-color:var(--red)}.mixed{color:var(--amber);border-color:var(--amber)}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}th{font-weight:600;font-size:12px;color:var(--muted)}
.strip span{display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:2px;vertical-align:middle}
.c-passed{background:var(--green)}.c-failed{background:var(--red)}.c-recovered{background:var(--amber)}
.filter{margin:8px 0}.filter label{margin-right:12px;cursor:pointer}.filter input{margin-right:4px}
body:has(#pf-android:checked) .p-ios:not(.p-android),body:has(#pf-ios:checked) .p-android:not(.p-ios){display:none}
details{margin:6px 0}summary{cursor:pointer}
`;

function stripCell(c: StripCell, session: number): string {
  const label = c === "recovered" ? "passed after a retry recovered" : c;
  return `<span class="c-${c}" title="session ${session}: ${label}"></span>`;
}

function signatureCard(s: SignatureView): string {
  const classes = s.classes.map((c) => `<span class="tag" title="${e(c.evidence)}">${e(c.class)}${s.classes.length > 1 ? ` ×${c.count}` : ""}</span>`).join("");
  const platformClass = s.platforms.map((p) => `p-${e(p)}`).join(" ");
  return `<div class="sig ${platformClass}">
<div>
<h3>${s.rank}. <code>${e(s.command)}</code> ${e(s.target)}</h3>
<p class="msg"><code>${e(s.message)}</code></p>
<p class="small">${e(s.countText)} · ${classes} <span class="tag">${e(s.statusText)}</span></p>
<p class="small muted">Flows: ${s.flows.map(e).join(", ")} · sessions ${s.sessions.join(", ")} · <a href="#ev-${e(s.id)}">evidence</a></p>
</div>
<div><div class="share">${s.sharePercent}%</div><div class="small muted" style="text-align:right">of failures</div></div>
</div>`;
}

function evidenceEntry(s: SignatureView, roots: readonly string[]): string {
  const img = image(roots, s.evidence.root, s.evidence.screenshot);
  const files = [s.evidence.screenshot, s.evidence.hierarchy, ...s.evidence.logs].filter((x): x is string => x !== null);
  const platformClass = s.platforms.map((p) => `p-${e(p)}`).join(" ");
  return `<div class="ev ${platformClass}" id="ev-${e(s.id)}">
<div>
<p><b>${s.rank}.</b> <code>${e(s.command)}</code> ${e(s.target)}</p>
<p class="small">Latest occurrence: session <code>${e(s.evidence.session)}</code>, step ${s.evidence.step}, flow folder <code>${e(s.evidence.flowFolder)}</code></p>
${files.length > 0 ? `<ul class="small">${files.map((f) => `<li><code>${e(f)}</code></li>`).join("")}</ul>` : ""}
</div>
<div>${img ? `<img alt="Screenshot of the failing step" src="${img}">` : ""}</div>
</div>`;
}

export function renderHtml(v: ReportView, roots: readonly string[]): string {
  const s = v.summary;
  const stats: [string, number][] = [
    ["sessions", s.sessions],
    ["flow runs", s.executions],
    ["failed", s.failed],
    ["recovered on retry", s.recoveredOnRetry],
    ["flaky flows", s.flaky],
    ["mixed outcomes", s.mixedOutcomes],
    ["signatures", s.signatures],
    ["warned steps", s.warnedSteps],
  ];
  const filter =
    v.platforms.length > 1
      ? `<div class="filter small">Platform: <label><input type="radio" name="pf" id="pf-all" checked>all</label><label><input type="radio" name="pf" id="pf-android">Android</label><label><input type="radio" name="pf" id="pf-ios">iOS</label> <span class="muted">(filters the sections below; the numbers above cover all platforms, use <code>--platform</code> for per-platform numbers)</span></div>`
      : "";
  const flowsRows = v.flows
    .map(
      (f) => `<tr class="p-${e(f.platform)}">
<td><b>${e(f.name)}</b>${f.fileName && f.fileName !== f.name ? ` <span class="muted small">${e(f.fileName)}.yaml</span>` : ""}<br><span class="small muted">${e(f.platform)}${f.suiteLabel ? ` · ${e(f.suiteLabel)}` : ""}</span></td>
<td class="strip">${f.strip.map((x) => stripCell(x.cell, x.session)).join("")}</td>
<td><span class="tag ${f.health === "flaky" ? "flaky" : f.health === "mixed-outcomes" ? "mixed" : ""}">${e(f.healthText)}</span>${
        f.health !== "consistent" ? `<div class="small muted">${e(f.healthEvidence)}</div>` : ""
      }${f.recoveredText ? `<div class="small">${e(f.recoveredText)}</div>` : ""}${f.definitionChanges.map((c) => `<div class="small">${e(c)}</div>`).join("")}${
        f.warnings > 0 ? `<div class="small muted">${f.warnings} warned step(s)</div>` : ""
      }</td></tr>`,
    )
    .join("\n");
  const hotspotRows = v.flows
    .flatMap((f) => f.hotspots.map((h) => ({ f, h })))
    .sort((a, b) => b.h.ratePercent - a.h.ratePercent || b.h.failed - a.h.failed)
    .map(({ f, h }) => `<tr class="p-${e(f.platform)}"><td>${e(f.displayName)}</td><td><code>${e(h.step)}</code></td><td>${h.failed} / ${h.reached}</td><td>${h.ratePercent}%</td></tr>`)
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="referrer" content="no-referrer">
<title>maestro-triage report</title>
<style>${CSS}</style>
</head>
<body>
<main>
<h1>maestro-triage report</h1>
<p class="muted small">maestro-triage ${e(v.tool.version)} · ${v.inputs.map((i) => `<code>${e(i)}</code>`).join(", ")}${v.platformFilter ? ` · platform ${e(v.platformFilter)}` : ""} · Not affiliated with mobile.dev. Maestro is a product of mobile.dev.</p>
<p class="small"><b>Before sharing:</b> this file embeds screenshots of failing steps, which may show personal data. Use <code>--no-screenshots</code> and <code>--no-logs</code> to leave them out.</p>
${filter}
<div class="stats">${stats.map(([k, n]) => `<div class="stat"><b>${n}</b><span class="muted small">${e(k)}</span></div>`).join("")}</div>
${s.topShareText ? `<p>${e(s.topShareText)}.</p>` : ""}

<h2>Recurring failure signatures</h2>
<p class="small muted">Ranked by count. A signature is the failing command, its target and the normalized error message. A shared signature is not a shared root cause.</p>
${v.signatures.length === 0 ? `<p>No failures.</p>` : v.signatures.map((x) => signatureCard(x)).join("\n")}

<h2>Flow stability</h2>
<p class="small muted">Last ${10} runs per flow, oldest first: <span class="strip"><span class="c-passed"></span></span> passed <span class="strip"><span class="c-failed"></span></span> failed <span class="strip"><span class="c-recovered"></span></span> passed after a retry recovered. Flows are matched across runs by name and file name.</p>
<table><thead><tr><th>Flow</th><th>Runs</th><th>Health</th></tr></thead><tbody>
${flowsRows}
</tbody></table>

<h2>Step hotspots</h2>
<p class="small muted">Failure rate per step among the runs that reached it.</p>
${hotspotRows ? `<table><thead><tr><th>Flow</th><th>Step</th><th>Failed / reached</th><th>Rate</th></tr></thead><tbody>\n${hotspotRows}\n</tbody></table>` : "<p>No failing steps.</p>"}
${
  v.ambiguous.length > 0
    ? `<h2>Ambiguous identities</h2><p class="small">These runs share a name and file name with another flow in the same session, so they are shown per session and not aggregated.</p><ul class="small">${v.ambiguous
        .map((a) => `<li>session ${a.session}: <code>${e(a.folder)}</code> ${e(a.outcome)}</li>`)
        .join("")}</ul>`
    : ""
}
${
  v.signatures.length > 0
    ? `<h2>Evidence</h2><p class="small muted">Latest occurrence of each signature. Paths are relative to the input folder.</p>\n${v.signatures.map((x) => evidenceEntry(x, roots)).join("\n")}`
    : ""
}
${v.notices.length > 0 ? `<h2>Notes</h2><ul class="small">${v.notices.map((n) => `<li>${e(n)}</li>`).join("")}</ul>` : ""}

<h2>Terms</h2>
<dl class="small">${v.terms.map((t) => `<dt><b>${e(t.term)}</b></dt><dd class="muted">${e(t.meaning)}</dd>`).join("")}</dl>
</main>
</body>
</html>
`;
}

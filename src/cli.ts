#!/usr/bin/env node
// maestro-triage command line. Reads Maestro output folders (never writes to
// them), prints a terminal summary and optionally writes HTML and JSON.
// Analysis makes no network calls.
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { analyze, load } from "./index.ts";
import type { Analysis, LoadResult, Platform } from "./index.ts";
import { renderHtml } from "./report/html.ts";
import { renderJson } from "./report/json.ts";
import { renderMarkdown } from "./report/markdown.ts";
import { renderTerminal } from "./report/terminal.ts";
import { buildView } from "./report/view.ts";

/** The package's own version, from src/ (development) or dist/src/ (published). */
const VERSION = ((): string => {
  for (const rel of ["../package.json", "../../package.json"]) {
    const url = new URL(rel, import.meta.url);
    if (!existsSync(url)) continue;
    const pkg = JSON.parse(readFileSync(url, "utf8")) as { name?: string; version: string };
    if (pkg.name === "maestro-triage") return pkg.version;
  }
  return "0.0.0";
})();

const HELP = `maestro-triage ${VERSION}: find unstable Maestro flows, recurring failures and failing steps across test runs.

Usage:
  maestro-triage [folder ...] [options]
  maestro-triage demo [options]        Report on a small bundled demo corpus

With no folder, reads Maestro's default output folder
($XDG_STATE_HOME/maestro/tests if set, else ~/.maestro/tests).
A folder can hold session folders (like ~/.maestro/tests or a --test-output-dir)
or be one session folder.

With no folder it also writes maestro-triage-report.html to the current
folder (--no-html skips it).

Options:
  --format <name>     terminal (default) or markdown (for $GITHUB_STEP_SUMMARY)
  --html <file>       Write a self-contained HTML report
  --no-html           Do not write the default HTML report (zero-argument run)
  --json <file>       Write JSON ("-" for stdout; the terminal summary is then skipped)
  --platform <name>   Only android or ios
  --label <name>      Suite label for sessions without run-meta.json (keeps apps apart)
  --no-screenshots    Leave screenshots out of the HTML report
  --no-logs           Leave log file references out of the reports
  --no-color          Plain terminal output (also when NO_COLOR is set)
  --color             Colour even when the output is not a terminal
  --verbose           Inputs, evidence paths and every unstable flow in the terminal
  --version           Print the version
  --help              Print this help

Exit codes: 0 analysed (failures found or not), 1 nothing analysed or an
unsupported input, 2 bad usage (including an output inside an input folder),
3 a report file could not be written.
`;

export const DEFAULT_HTML = "maestro-triage-report.html";
export const DEMO_HTML = "maestro-triage-demo.html";

/** One input per platform folder of the bundled demo corpus. */
function demoRoots(): string[] {
  return readdirSync(DEMO_CORPUS, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => join(DEMO_CORPUS, d.name))
    .sort();
}
/** The bundled demo corpus: demo/corpus in the package (next to src/ and dist/). */
export const DEMO_CORPUS = ((): string => {
  for (const rel of ["../demo/corpus", "../../demo/corpus"]) {
    const url = new URL(rel, import.meta.url);
    if (existsSync(url)) return fileURLToPath(url);
  }
  return fileURLToPath(new URL("../../demo/corpus", import.meta.url));
})();

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface RunEnv {
  env: Record<string, string | undefined>;
  home: string;
  isTTY: boolean;
}

/** "~/…" for paths under the home folder, so reports do not carry the user's home path. */
function display(path: string, home: string): string {
  const abs = resolve(path);
  let realHome = home;
  try {
    realHome = realpathSync(home);
  } catch {
    // home may not exist (tests, containers)
  }
  for (const h of [home, realHome]) {
    if (abs === h || abs.startsWith(`${h}/`)) return `~${abs.slice(h.length)}`;
  }
  return path;
}

export function defaultInput(env: RunEnv["env"], home: string): string {
  const xdg = env["XDG_STATE_HOME"];
  return xdg ? join(xdg, "maestro", "tests") : join(home, ".maestro", "tests");
}

export function run(args: readonly string[], runEnv: RunEnv): RunResult {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...args],
      allowPositionals: true,
      options: {
        html: { type: "string" },
        format: { type: "string" },
        json: { type: "string" },
        platform: { type: "string" },
        label: { type: "string" },
        "no-screenshots": { type: "boolean" },
        "no-logs": { type: "boolean" },
        "no-color": { type: "boolean" },
        color: { type: "boolean" },
        "no-html": { type: "boolean" },
        verbose: { type: "boolean" },
        version: { type: "boolean" },
        help: { type: "boolean" },
      },
    });
  } catch (err) {
    return { code: 2, stdout: "", stderr: `${(err as Error).message}\n\n${HELP}` };
  }
  const o = parsed.values;
  if (o.version) return { code: 0, stdout: `${VERSION}\n`, stderr: "" };
  if (o.help) return { code: 0, stdout: HELP, stderr: "" };
  const platform = o.platform ?? null;
  if (platform !== null && platform !== "android" && platform !== "ios") {
    return { code: 2, stdout: "", stderr: `--platform must be android or ios, not ${JSON.stringify(platform)}\n` };
  }

  const format = o.format ?? "terminal";
  if (format !== "terminal" && format !== "markdown") return { code: 2, stdout: "", stderr: `--format must be terminal or markdown, not ${JSON.stringify(format)}\n` };
  if (o.html === "" || o.json === "") return { code: 2, stdout: "", stderr: `--html and --json need a file name ("-" for JSON on stdout)\n` };

  const demo = parsed.positionals[0] === "demo";
  if (demo && parsed.positionals.length > 1) return { code: 2, stdout: "", stderr: "demo takes no folders\n" };
  if (demo && !existsSync(DEMO_CORPUS)) return { code: 1, stdout: "", stderr: "the bundled demo corpus is missing from this installation\n" };
  const usedDefault = parsed.positionals.length === 0;
  const inputs = demo ? demoRoots() : usedDefault ? [defaultInput(runEnv.env, runEnv.home)] : parsed.positionals;
  const shown = inputs.map((i) => display(i, runEnv.home));
  if (usedDefault && !existsSync(inputs[0]!)) {
    return {
      code: 1,
      stdout: "",
      stderr: `No Maestro output at ${shown[0]}. Run \`maestro test\` first, or pass the folder you gave to --test-output-dir.\n`,
    };
  }
  const roots = inputs.map(realOrResolved);

  // Reports are never written into an input folder (input folders are only read).
  const htmlPath = o.html ?? ((usedDefault || demo) && !o["no-html"] ? (demo ? DEMO_HTML : DEFAULT_HTML) : null);
  const outputs = [o.html, o.json && o.json !== "-" ? o.json : undefined].filter((x): x is string => x !== undefined);
  for (const out of outputs) {
    if (insideAny(out, roots)) {
      return { code: 2, stdout: "", stderr: `Refusing to write ${out}: it is inside an input folder, which maestro-triage only reads.\n` };
    }
  }
  const defaultHtmlInsideInput = o.html === undefined && htmlPath !== null && insideAny(htmlPath, roots);

  const loaded: LoadResult = load(inputs, o.label ? { label: o.label } : {});
  const filtered: LoadResult =
    platform === null
      ? loaded
      : { ...loaded, sessions: loaded.sessions.map((s) => ({ ...s, flows: s.flows.filter((f) => f.platform === platform) })).filter((s) => s.flows.length > 0) };
  const analysis: Analysis = analyze(filtered);
  const view = buildView(filtered, analysis, { version: VERSION, inputs: demo ? ["bundled demo corpus"] : shown, platformFilter: platform as Platform | null, defaultFolder: usedDefault }, {
    screenshots: !o["no-screenshots"],
    logs: !o["no-logs"],
  });
  view.notices = view.notices.map((n) => shortenHome(n, runEnv.home));
  view.details = view.details.map((n) => shortenHome(n, runEnv.home));
  if (platform !== null && analysis.sessions.length === 0 && loaded.sessions.length > 0) {
    view.notices.unshift(`no ${platform} runs; ${loaded.sessions.length} session(s) hold other platforms`);
  }

  const lines: string[] = [];
  let writeFailed = false;
  const write = (path: string, content: string, label: string): void => {
    try {
      const existed = existsSync(path);
      writeFileSync(path, content);
      lines.push(`${label}: ${display(resolve(path), runEnv.home)}${existed ? " (replaced the existing file)" : ""}`);
    } catch (err) {
      writeFailed = true;
      lines.push(`${label} not written: ${shortenHome((err as Error).message, runEnv.home)}`);
    }
  };
  if (htmlPath !== null) {
    if (analysis.sessions.length === 0) lines.push("HTML report not written: no sessions to report");
    else if (defaultHtmlInsideInput) lines.push(`HTML report not written: ${DEFAULT_HTML} would land inside the input folder; use --html <file>`);
    else write(htmlPath, renderHtml(view, roots), "HTML report");
  }
  let stdout = "";
  if (o.json) {
    // JSON carries paths only (no images, no log content), so --no-screenshots and --no-logs do not change it.
    const json = renderJson(analysis, { version: VERSION, inputs: shown, platformFilter: platform as Platform | null, notices: view.notices, details: view.details, range: view.range });
    if (o.json === "-") stdout = json;
    else write(o.json, json, "JSON report");
  }

  const code = writeFailed ? 3 : loaded.errors.length > 0 || analysis.sessions.length === 0 ? 1 : 0;
  if (o.json === "-") {
    // stdout is the JSON; everything else goes to stderr.
    const problems = [...loaded.errors.map((e) => `error: ${shortenHome(e, runEnv.home)}`), ...(analysis.sessions.length === 0 ? ["no sessions analysed"] : [])];
    return { code, stdout, stderr: [...problems, ...lines].map((l) => `${l}\n`).join("") };
  }
  if (format === "markdown") {
    // stdout is the Markdown (redirect it to $GITHUB_STEP_SUMMARY); file lines go to stderr.
    return { code, stdout: renderMarkdown(view), stderr: lines.map((l) => `${l}\n`).join("") };
  }
  const colour = Boolean(o.color) || (runEnv.isTTY && !o["no-color"] && !runEnv.env["NO_COLOR"]);
  stdout = renderTerminal(view, { colour, verbose: Boolean(o.verbose) }) + (lines.length > 0 ? `\n${lines.join("\n")}\n` : "");
  return { code, stdout, stderr: "" };
}

function realOrResolved(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

/** True when path (an output file, existing or not) would be inside one of the input roots. */
function insideAny(path: string, roots: readonly string[]): boolean {
  const dir = realOrResolved(dirname(resolve(path)));
  const target = join(dir, basename(path));
  return roots.some((r) => target === r || target.startsWith(`${r}/`));
}

/** Replaces the home folder (and its real path) with "~" in free text. */
function shortenHome(text: string, home: string): string {
  let out = text;
  for (const h of new Set([realOrResolved(home), home])) if (h.length > 1) out = out.split(`${h}/`).join("~/");
  return out;
}

// import.meta.main needs Node >= 22.18; compare paths instead (works through npm bin symlinks).
function invokedDirectly(): boolean {
  try {
    return process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  const result = run(process.argv.slice(2), { env: process.env, home: homedir(), isTTY: Boolean(process.stdout.isTTY) });
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exitCode = result.code;
}

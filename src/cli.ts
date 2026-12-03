#!/usr/bin/env node
// maestro-triage command line. Reads Maestro output folders (never writes to
// them), prints a terminal summary and optionally writes HTML and JSON.
// Analysis makes no network calls.
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { analyze, load } from "./index.ts";
import type { Analysis, LoadResult, Platform } from "./index.ts";
import { renderHtml } from "./report/html.ts";
import { renderJson } from "./report/json.ts";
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

With no folder, reads Maestro's default output folder
($XDG_STATE_HOME/maestro/tests if set, else ~/.maestro/tests).
A folder can hold session folders (like ~/.maestro/tests or a --test-output-dir)
or be one session folder.

With no folder it also writes maestro-triage-report.html to the current
folder (--no-html skips it).

Options:
  --html <file>       Write a self-contained HTML report
  --no-html           Do not write the default HTML report (zero-argument run)
  --json <file>       Write JSON ("-" for stdout; the terminal summary is then skipped)
  --platform <name>   Only android or ios
  --label <name>      Suite label for sessions without run-meta.json (keeps apps apart)
  --no-screenshots    Leave screenshots out of the HTML report
  --no-logs           Leave log file references out of the reports
  --no-color          Plain terminal output (also when NO_COLOR is set)
  --verbose           Inputs, evidence paths and every unstable flow in the terminal
  --version           Print the version
  --help              Print this help

Exit codes: 0 analysed (failures found or not), 1 nothing readable or an
unsupported input, 2 bad usage.
`;

export const DEFAULT_HTML = "maestro-triage-report.html";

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
        json: { type: "string" },
        platform: { type: "string" },
        label: { type: "string" },
        "no-screenshots": { type: "boolean" },
        "no-logs": { type: "boolean" },
        "no-color": { type: "boolean" },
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

  const usedDefault = parsed.positionals.length === 0;
  const inputs = usedDefault ? [defaultInput(runEnv.env, runEnv.home)] : parsed.positionals;
  const shown = inputs.map((i) => display(i, runEnv.home));
  if (usedDefault && !existsSync(inputs[0]!)) {
    return {
      code: 1,
      stdout: "",
      stderr: `No Maestro output at ${shown[0]}. Run \`maestro test\` first, or pass the folder you gave to --test-output-dir.\n`,
    };
  }

  const loaded: LoadResult = load(inputs, o.label ? { label: o.label } : {});
  const filtered: LoadResult =
    platform === null ? loaded : { ...loaded, sessions: loaded.sessions.map((s) => ({ ...s, flows: s.flows.filter((f) => f.platform === platform) })).filter((s) => s.flows.length > 0) };
  const analysis: Analysis = analyze(filtered);
  const view = buildView(filtered, analysis, { version: VERSION, inputs: shown, platformFilter: platform as Platform | null, defaultFolder: usedDefault }, {
    screenshots: !o["no-screenshots"],
    logs: !o["no-logs"],
  });

  let stdout = "";
  let stderr = "";
  const roots = inputs.map((i) => {
    try {
      return realpathSync(i);
    } catch {
      return resolve(i);
    }
  });
  const htmlPath = o.html ?? (usedDefault && !o["no-html"] ? DEFAULT_HTML : null);
  let htmlLine = "";
  if (htmlPath !== null && analysis.sessions.length > 0) {
    const existed = existsSync(htmlPath);
    writeFileSync(htmlPath, renderHtml(view, roots));
    htmlLine = `HTML report: ${display(resolve(htmlPath), runEnv.home)}${existed ? " (replaced the existing file)" : ""}\n`;
  }
  if (o.json) {
    // JSON carries paths only (no images, no log content), so --no-screenshots and --no-logs do not change it.
    const json = renderJson(analysis, { version: VERSION, inputs: shown, platformFilter: platform as Platform | null, notices: view.notices });
    if (o.json === "-") stdout += json;
    else {
      writeFileSync(o.json, json);
      stderr += `JSON report: ${o.json}\n`;
    }
  }
  if (o.json !== "-") {
    const colour = runEnv.isTTY && !o["no-color"] && !runEnv.env["NO_COLOR"];
    stdout = renderTerminal(view, { colour, verbose: Boolean(o.verbose) }) + (htmlLine ? `\n${htmlLine}` : "") + stdout;
  } else {
    stderr = htmlLine + stderr;
  }
  const code = loaded.errors.length > 0 || (analysis.sessions.length === 0 && loaded.incomplete.length === 0) ? 1 : 0;
  return { code, stdout, stderr };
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

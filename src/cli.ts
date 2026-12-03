#!/usr/bin/env node
// Entry point. Only --version and --help exist so far.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const VERSION = "0.0.0";

const HELP = `maestro-triage ${VERSION}

Not implemented yet. See https://github.com/cozgur/maestro-triage

Options:
  --version  Print the version
  --help     Print this help
`;

export function run(args: readonly string[]): { code: number; stdout: string } {
  if (args.includes("--version")) return { code: 0, stdout: `${VERSION}\n` };
  if (args.length === 0 || args.includes("--help")) return { code: 0, stdout: HELP };
  return { code: 2, stdout: `Unknown arguments: ${args.join(" ")}\n${HELP}` };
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
  const result = run(process.argv.slice(2));
  process.stdout.write(result.stdout);
  process.exitCode = result.code;
}

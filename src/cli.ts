#!/usr/bin/env node
// Entry point. CP0 skeleton: only --version and --help exist.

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

if (import.meta.main) {
  const result = run(process.argv.slice(2));
  process.stdout.write(result.stdout);
  process.exitCode = result.code;
}

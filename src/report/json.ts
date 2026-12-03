// JSON output: the analysis plus the inputs and notices, for tools and CI.
import type { Analysis, Platform } from "../index.ts";

export const JSON_SCHEMA_VERSION = 1;

export function renderJson(
  analysis: Analysis,
  meta: { version: string; inputs: string[]; platformFilter: Platform | null; notices: string[] },
): string {
  return (
    JSON.stringify(
      {
        jsonVersion: JSON_SCHEMA_VERSION,
        tool: { name: "maestro-triage", version: meta.version },
        inputs: meta.inputs,
        platformFilter: meta.platformFilter,
        notices: meta.notices,
        analysis,
      },
      null,
      2,
    ) + "\n"
  );
}

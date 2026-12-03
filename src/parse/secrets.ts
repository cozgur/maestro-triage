// Secret handling at ingestion.
//
// commands.json stores every --env value and every MAESTRO_* shell variable in
// plain text (docs/facts.md §7.1), and evaluated commands carry interpolated
// values such as typed text. Rules:
//   - Only allowlisted env keys reach the model (ENV_ALLOWLIST).
//   - All other env values, and every inputText value, are collected as
//     secrets and scrubbed from any string that does reach the model.
//   - inputText values are never shown (REDACTED_INPUT).
// Threshold: values shorter than MIN_SECRET_LENGTH and true/false/null are not
// scrubbed from text (the env map itself is always dropped). Allowlisted keys
// are never scrubbed.
// Limit: only values that came from env or inputText are known here; a secret
// from any other source (e.g. a literal in a flow file) cannot be detected.

export const ENV_ALLOWLIST: ReadonlySet<string> = new Set(["MAESTRO_FILENAME"]);
export const REDACTED = "[redacted]";
export const REDACTED_INPUT = "[redacted input]";

/** Values too short or too common to scrub without destroying unrelated text. */
const MIN_SECRET_LENGTH = 4;
const NOT_SECRETS: ReadonlySet<string> = new Set(["true", "false", "null", "undefined"]);

export class Scrubber {
  private readonly secrets: string[] = [];

  add(value: unknown): void {
    if (typeof value !== "string") return;
    const v = value.trim();
    if (v.length < MIN_SECRET_LENGTH || NOT_SECRETS.has(v.toLowerCase())) return;
    if (!this.secrets.includes(v)) {
      this.secrets.push(v);
      // Longest first, so a secret that contains another is replaced whole.
      this.secrets.sort((a, b) => b.length - a.length);
    }
  }

  /** True when text contains a known secret. */
  contains(text: string): boolean {
    return this.secrets.some((s) => text.includes(s));
  }

  scrub(text: string): string {
    let out = text;
    for (const s of this.secrets) out = out.split(s).join(REDACTED);
    return out;
  }

  scrubOrNull(text: string | null): string | null {
    return text === null ? null : this.scrub(text);
  }
}

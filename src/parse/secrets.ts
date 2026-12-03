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

const MIN_SECRET_LENGTH = 4;
const NOT_SECRETS: ReadonlySet<string> = new Set(["true", "false", "null"]);

/**
 * Maestro's file-name slug for a step argument (StepArtifactNaming at
 * cli-2.13.0): illegal characters removed, whitespace and slashes to "_",
 * runs of "-" or "_" collapsed, edge "-_. " trimmed.
 */
export function maestroSlug(raw: string): string {
  return raw
    .replace(/[<>:"|?*\p{Cc}]/gu, "")
    .replace(/[/\\\s]+/g, "_")
    .replace(/([-_])\1+/g, "$1")
    .replace(/^[-_. ]+|[-_. ]+$/g, "");
}

export class Scrubber {
  private readonly secrets: string[] = [];

  add(value: unknown): void {
    if (typeof value !== "string") return;
    const v = value.trim();
    if (v.length < MIN_SECRET_LENGTH || NOT_SECRETS.has(v.toLowerCase())) return;
    if (!this.secrets.includes(v)) this.secrets.push(v);
  }

  /** True when text contains a known secret. */
  contains(text: string): boolean {
    return this.secrets.some((s) => text.includes(s));
  }

  /**
   * True when an artifact path may carry a secret: the raw value, its Maestro
   * file-name slug, or a slug prefix of at least MIN_SECRET_LENGTH characters
   * where Maestro cut the slug (end of the file stem).
   */
  pathMayContain(path: string): boolean {
    if (this.contains(path)) return true;
    const stem = (path.split("/").pop() ?? path).replace(/\.[^.]*$/, "").replace(/-diff$/, "");
    for (const s of this.secrets) {
      const slug = maestroSlug(s);
      if (slug.length < MIN_SECRET_LENGTH) continue;
      if (stem.includes(slug)) return true;
      for (let k = slug.length - 1; k >= MIN_SECRET_LENGTH; k--) {
        if (stem.endsWith(slug.slice(0, k))) return true;
      }
    }
    return false;
  }

  /** Replaces every range covered by any secret (overlaps merged) with REDACTED. */
  scrub(text: string): string {
    const ranges: [number, number][] = [];
    for (const s of this.secrets) {
      for (let i = text.indexOf(s); i >= 0; i = text.indexOf(s, i + 1)) ranges.push([i, i + s.length]);
    }
    if (ranges.length === 0) return text;
    ranges.sort((a, b) => a[0] - b[0]);
    let out = "";
    let pos = 0;
    let [start, end] = ranges[0]!;
    for (const [a, b] of ranges.slice(1)) {
      if (a <= end) end = Math.max(end, b);
      else {
        out += text.slice(pos, start) + REDACTED;
        pos = end;
        [start, end] = [a, b];
      }
    }
    return out + text.slice(pos, start) + REDACTED + text.slice(end);
  }

  scrubOrNull(text: string | null): string | null {
    return text === null ? null : this.scrub(text);
  }
}

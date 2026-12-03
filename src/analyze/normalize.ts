// Normalization for failure signatures and step identities.
// Every rule is listed with its reason and an example in docs/normalization.md.
// Conservative: a rule only rewrites text that is clearly a generated value;
// when unsure, text is kept, so different failures are never merged.

export interface Rule {
  name: string;
  pattern: RegExp;
  replacement: string;
}

export const RULES: readonly Rule[] = [
  {
    name: "uuid",
    pattern: /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g,
    replacement: "<uuid>",
  },
  {
    name: "timestamp",
    pattern: /\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?\b/g,
    replacement: "<timestamp>",
  },
  {
    name: "hex-id",
    pattern: /\b(?=[0-9a-fA-F]*\d)(?=[0-9a-fA-F]*[a-fA-F])[0-9a-fA-F]{16,}\b/g,
    replacement: "<hex>",
  },
  {
    name: "long-number",
    pattern: /\b\d{6,}\b/g,
    replacement: "<number>",
  },
  {
    name: "point",
    pattern: /\(\s*\d{1,5}\s*,\s*\d{1,5}\s*\)|\b\d{1,3}%\s*,\s*\d{1,3}%/g,
    replacement: "<point>",
  },
  {
    name: "whitespace",
    pattern: /\s+/g,
    replacement: " ",
  },
];

export function normalize(text: string): string {
  let out = text;
  for (const r of RULES) out = out.replace(r.pattern, r.replacement);
  return out.trim();
}

/**
 * Targets keep their content: selector text and ids are what the test acts
 * on (an order number, an OTP, a SKU), so only whitespace is normalized. The
 * one exception is a point tap, whose target is a coordinate by definition.
 */
export function normalizeTarget(commandType: string, target: string | null): string {
  if (target === null) return "";
  if (/^tapOnPoint/.test(commandType)) return "<point>";
  return target.replace(/\s+/g, " ").trim();
}

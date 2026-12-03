// Renders terminal text (with the ANSI colours maestro-triage uses) as an SVG
// image for the README and the hosted demo. No dependencies.
//
// usage: node scripts/site/terminal-svg.ts <input.txt> <output.svg>
import { readFileSync, writeFileSync } from "node:fs";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("usage: terminal-svg.ts <input.txt> <output.svg>");
  process.exit(2);
}
const COLOURS: Record<string, string> = { "31": "#ff6b6b", "32": "#5fd068", "33": "#f0b44c", "2": "#8e8e93", "1": "#ffffff" };
const esc = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const lines = readFileSync(input, "utf8").replace(/\n$/, "").split("\n");
const CH = 9.2; // generous: viewers may substitute a wider monospace font
const LH = 19;
const width = Math.ceil(Math.max(...lines.map((l) => l.replace(/\u001b\[[0-9;]*m/g, "").length)) * CH + 40);
const height = lines.length * LH + 40;
const rows = lines.map((line, i) => {
  const parts: string[] = [];
  let colour: string | null = null;
  let bold = false;
  for (const piece of line.split(/(\u001b\[[0-9;]*m)/)) {
    const m = /^\u001b\[([0-9;]*)m$/.exec(piece);
    if (m) {
      const code = m[1]!;
      if (code === "0" || code === "") [colour, bold] = [null, false];
      else if (code === "1") bold = true;
      else colour = COLOURS[code] ?? colour;
      continue;
    }
    if (piece === "") continue;
    const attrs = `${colour ? ` fill="${colour}"` : ""}${bold ? ' font-weight="700"' : ""}`;
    parts.push(attrs ? `<tspan${attrs}>${esc(piece)}</tspan>` : esc(piece));
  }
  return `<text x="20" y="${30 + i * LH}" xml:space="preserve">${parts.join("")}</text>`;
});
writeFileSync(
  output,
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="maestro-triage terminal output">
<rect width="100%" height="100%" rx="8" fill="#1c1c1e"/>
<g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="14" fill="#e5e5ea">
${rows.join("\n")}
</g>
</svg>
`,
);

/**
 * Parse + serialise clipboard payloads.
 * Lifted from datasette-sheets, with control-type / dropdown attrs
 * dropped (we don't have those formats).
 */

export interface ClipboardCell {
  value: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  textColor?: string;
  fillColor?: string;
  hAlign?: "left" | "center" | "right";
  /** Raw formula text (``=…``) when the source carried one and the
   *  paste came from another pocket-lotus tab. Read out of
   *  ``data-sheets-formula`` on the pasted HTML. */
  formula?: string;
}

export interface CopyCell {
  value: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  textColor?: string;
  fillColor?: string;
  hAlign?: "left" | "center" | "right";
  numeric?: boolean;
  formula?: string;
}

export interface ParsedClipboard {
  grid: ClipboardCell[][];
  /** Top-left cell id of the source range — only set when the html
   *  came from another pocket-lotus tab. Used to compute the
   *  (dRow, dCol) delta for relative-ref shifting. */
  sourceAnchor?: string;
}

function parseHtmlTable(html: string): ParsedClipboard | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const table = doc.querySelector("table");
  if (!table) return null;

  const sourceAnchor =
    table.getAttribute("data-sheets-source-anchor") ?? undefined;

  const rows: ClipboardCell[][] = [];
  for (const tr of table.querySelectorAll("tr")) {
    const row: ClipboardCell[] = [];
    for (const cell of tr.querySelectorAll("th, td")) {
      const el = cell as HTMLElement;
      const value = (el.textContent ?? "").trim();

      const style = el.getAttribute("style") ?? "";
      const decls = parseInlineStyle(style);

      const isBoldStyle = isBoldFontWeight(decls.get("font-weight"));
      const isTh = el.tagName === "TH";
      const hasBoldChild = el.querySelector("b, strong") !== null;
      const bold = isBoldStyle || isTh || hasBoldChild;

      const isItalicStyle = decls.get("font-style") === "italic";
      const hasItalicChild = el.querySelector("i, em") !== null;
      const italic = isItalicStyle || hasItalicChild;

      const decoration =
        decls.get("text-decoration") ?? decls.get("text-decoration-line") ?? "";
      const isUnderlineStyle = /\bunderline\b/i.test(decoration);
      const hasUnderlineChild = el.querySelector("u") !== null;
      const underline = isUnderlineStyle || hasUnderlineChild;

      const isStrikeStyle = /\bline-through\b/i.test(decoration);
      const hasStrikeChild = el.querySelector("s, strike, del") !== null;
      const strikethrough = isStrikeStyle || hasStrikeChild;

      const textColor = decls.get("color");
      const bgShorthand = decls.get("background");
      const fillColor =
        decls.get("background-color") ??
        (bgShorthand && isColorLikeValue(bgShorthand) ? bgShorthand : undefined);
      const textAlignRaw = decls.get("text-align");
      const hAlign: "left" | "center" | "right" | undefined =
        textAlignRaw === "left" || textAlignRaw === "center" || textAlignRaw === "right"
          ? textAlignRaw
          : undefined;

      const formula = el.getAttribute("data-sheets-formula") ?? undefined;

      row.push({
        value,
        bold: bold || undefined,
        italic: italic || undefined,
        underline: underline || undefined,
        strikethrough: strikethrough || undefined,
        textColor,
        fillColor,
        hAlign,
        formula,
      });
    }
    rows.push(row);
  }

  if (rows.length === 0) return null;
  return { grid: rows, sourceAnchor };
}

function parsePlainText(text: string): ClipboardCell[][] {
  const trimmed = text.endsWith("\n") ? text.slice(0, -1) : text;
  const lines = trimmed.split("\n");

  if (lines.some((l) => l.includes("\t"))) {
    return lines.map((line) =>
      line === "" ? [{ value: "" }] : line.split("\t").map((c) => ({ value: c })),
    );
  }

  // Markdown table: only when line 2 is an actual separator row.
  if (
    lines.length >= 2 &&
    /^\s*\|/.test(lines[0]) &&
    /^\s*\|[\s\-:|]+\|\s*$/.test(lines[1])
  ) {
    return lines
      .filter((_, i) => i !== 1)
      .map((line) => {
        const inner = line.replace(/^\s*\|\s*/, "").replace(/\s*\|\s*$/, "");
        return inner.split(/\s*\|\s*/).map((c) => ({ value: c }));
      });
  }

  return [[{ value: text }]];
}

export function parseClipboardData(data: DataTransfer): ParsedClipboard {
  const html = data.getData("text/html");
  if (html) {
    const parsed = parseHtmlTable(html);
    if (parsed) return parsed;
  }
  const text = data.getData("text/plain");
  if (text) return { grid: parsePlainText(text) };
  return { grid: [] };
}

function parseInlineStyle(style: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const decl of style.split(";")) {
    const ix = decl.indexOf(":");
    if (ix === -1) continue;
    const k = decl.slice(0, ix).trim().toLowerCase();
    const v = decl.slice(ix + 1).trim();
    if (k && v) out.set(k, v);
  }
  return out;
}

function isBoldFontWeight(value: string | undefined): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  if (v === "bold" || v === "bolder") return true;
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 600;
}

function isColorLikeValue(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (/\burl\s*\(/i.test(v)) return false;
  if (v.startsWith("#")) return /^#[0-9a-f]{3,8}$/i.test(v);
  if (/^(?:rgba?|hsla?)\s*\(/i.test(v)) return /^[a-z]+\s*\([^)]*\)$/i.test(v);
  return /^[a-z][a-z0-9-]*$/i.test(v);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Build clipboard payloads matching the shape Google Sheets emits:
 *   - text/html  → <table> with per-cell styles + data-sheets-* attrs
 *   - text/plain → TSV
 *
 * The table carries ``data-sheets-source-anchor`` (top-left of the
 * copied range), and any cell whose source had a formula carries
 * ``data-sheets-formula``. External apps ignore unknown attrs;
 * pocket-lotus's paste reads them to enable relative-ref shifting.
 */
export function buildCopyPayload(
  grid: CopyCell[][],
  sourceAnchor?: string,
): { html: string; text: string } {
  const rowsHtml = grid
    .map((row) => {
      const tds = row
        .map((cell) => {
          const align = cell.hAlign
            ? `text-align:${cell.hAlign};`
            : cell.numeric
              ? "text-align:right;"
              : "";
          const weight = cell.bold ? "font-weight:bold;" : "";
          const fontStyle = cell.italic ? "font-style:italic;" : "";
          const decorations: string[] = [];
          if (cell.underline) decorations.push("underline");
          if (cell.strikethrough) decorations.push("line-through");
          const deco = decorations.length
            ? `text-decoration:${decorations.join(" ")};`
            : "";
          const colorDecl = cell.textColor ? `color:${cell.textColor};` : "";
          const fillDecl = cell.fillColor
            ? `background-color:${cell.fillColor};`
            : "";
          const formulaAttr = cell.formula
            ? ` data-sheets-formula="${escapeHtml(cell.formula)}"`
            : "";
          return (
            `<td style="overflow:hidden;padding:2px 3px 2px 3px;` +
            `vertical-align:bottom;${align}${weight}${fontStyle}${deco}` +
            `${colorDecl}${fillDecl}"${formulaAttr}>` +
            escapeHtml(cell.value) +
            `</td>`
          );
        })
        .join("");
      return `<tr style="height:21px;">${tds}</tr>`;
    })
    .join("");

  const anchorAttr = sourceAnchor
    ? ` data-sheets-source-anchor="${escapeHtml(sourceAnchor)}"`
    : "";
  const html =
    "<google-sheets-html-origin>" +
    '<style type="text/css"><!--td {border: 1px solid #cccccc;}' +
    "br {mso-data-placement:same-cell;}--></style>" +
    '<table xmlns="http://www.w3.org/1999/xhtml" cellspacing="0" ' +
    'cellpadding="0" dir="ltr" border="1" style="table-layout:fixed;' +
    "font-size:10pt;font-family:Arial;width:0px;border-collapse:collapse;" +
    'border:none"' +
    anchorAttr +
    "><tbody>" +
    rowsHtml +
    "</tbody></table>";

  const text = grid.map((row) => row.map((c) => c.value).join("\t")).join("\n");
  return { html, text };
}

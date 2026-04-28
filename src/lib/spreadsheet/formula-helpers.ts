/**
 * Formula edit helpers — autocomplete prefix detection, signature
 * help, ref colouring. Lifted (with light edits) from datasette-sheets;
 * SQL/named-range catalog entries dropped, engine import path updated.
 */
import { WasmSheet } from "../../../vendor/lotus-wasm/lotus_wasm.js";
import { indexToCol, parseCellIdRaw, parseRange, spillAt } from "../engine";

export function canInsertCellRef(text: string, cursorPos: number): boolean {
  if (!text.startsWith("=")) return false;
  if (cursorPos < 1) return false;
  const before = text.slice(1, cursorPos);
  let inString = false;
  let stringChar = "";
  let lastKind: "operator" | "value" = "operator";
  for (let i = 0; i < before.length; i++) {
    const ch = before[i];
    if (inString) {
      if (ch === stringChar) {
        inString = false;
        lastKind = "value";
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = true;
      stringChar = ch;
      continue;
    }
    if (/\s/.test(ch)) continue;
    if ("+-*/%^(,:".includes(ch)) lastKind = "operator";
    else if (ch === ")") lastKind = "value";
    else lastKind = "value";
  }
  if (inString) return false;
  if (lastKind !== "operator") return false;
  let next = cursorPos;
  while (next < text.length && /\s/.test(text[next])) next++;
  const charAfter = text[next];
  if (charAfter && /[a-zA-Z0-9"']/.test(charAfter)) return false;
  return true;
}

export interface FormulaToken { start: number; end: number; kind: string }

export function formulaTokens(formula: string): FormulaToken[] {
  if (!formula.startsWith("=")) return [];
  try {
    return JSON.parse(WasmSheet.formula_tokens(formula)) as FormulaToken[];
  } catch {
    return [];
  }
}

function isStringToken(formula: string, t: FormulaToken): boolean {
  if (t.kind === "string") return true;
  if (t.kind === "unknown") {
    const first = formula[t.start];
    return first === '"' || first === "'";
  }
  return false;
}

export function isCursorInString(text: string, cursor: number): boolean {
  for (const t of formulaTokens(text)) {
    if (cursor <= t.start) continue;
    if (!isStringToken(text, t)) continue;
    if (t.kind === "string" && cursor >= t.end) continue;
    return true;
  }
  return false;
}

const REF_COLORS = [
  "#1a73e8", "#e8710a", "#9334e6", "#e52592",
  "#12b5cb", "#34a853", "#ea4335", "#f9ab00",
];

export function getRefColor(index: number): string {
  return REF_COLORS[index % REF_COLORS.length];
}

export const NAME_REF_COLOR = "#5b21b6";
export const STRING_COLOR = "#188038";

export function findStringLiterals(formula: string): { start: number; end: number }[] {
  return formulaTokens(formula)
    .filter((t) => isStringToken(formula, t))
    .map(({ start, end }) => ({ start, end }));
}

export type FormulaRefKind =
  | "cell"
  | "range"
  | "whole_column"
  | "whole_row"
  | "name"
  | "spill";

export interface FormulaRef {
  start: number;
  end: number;
  text: string;
  kind: FormulaRefKind;
  cells: string[];
  color: string;
}

interface RustRef {
  start: number;
  end: number;
  text: string;
  kind?: FormulaRefKind;
  cells: string[];
}

// ── Function catalog (subset; pocket-lotus is a fixed grid w/ no SQL) ──

export interface FnParam { name: string; optional?: boolean; repeatable?: boolean }
export interface FnInfo { name: string; params: FnParam[]; summary: string }

export const FUNCTION_CATALOG: Record<string, FnInfo> = {
  SUM: { name: "SUM", params: [{ name: "value1" }, { name: "value2", optional: true, repeatable: true }], summary: "Sum of numbers and/or cells." },
  AVERAGE: { name: "AVERAGE", params: [{ name: "value1" }, { name: "value2", optional: true, repeatable: true }], summary: "Arithmetic mean, ignoring text." },
  COUNT: { name: "COUNT", params: [{ name: "value1" }, { name: "value2", optional: true, repeatable: true }], summary: "Count cells with numeric values." },
  COUNTA: { name: "COUNTA", params: [{ name: "value1" }, { name: "value2", optional: true, repeatable: true }], summary: "Count non-empty cells." },
  MIN: { name: "MIN", params: [{ name: "value1" }, { name: "value2", optional: true, repeatable: true }], summary: "Smallest numeric value." },
  MAX: { name: "MAX", params: [{ name: "value1" }, { name: "value2", optional: true, repeatable: true }], summary: "Largest numeric value." },
  IF: { name: "IF", params: [{ name: "condition" }, { name: "value_if_true" }, { name: "value_if_false", optional: true }], summary: "Branch on a condition." },
  AND: { name: "AND", params: [{ name: "logical1" }, { name: "logical2", optional: true, repeatable: true }], summary: "TRUE when all args truthy." },
  OR: { name: "OR", params: [{ name: "logical1" }, { name: "logical2", optional: true, repeatable: true }], summary: "TRUE when any arg truthy." },
  NOT: { name: "NOT", params: [{ name: "logical" }], summary: "Logical negation." },
  ROUND: { name: "ROUND", params: [{ name: "value" }, { name: "decimals", optional: true }], summary: "Round to N decimal places (default 0)." },
  ABS: { name: "ABS", params: [{ name: "value" }], summary: "Absolute value." },
  CONCAT: { name: "CONCAT", params: [{ name: "text1" }, { name: "text2", optional: true, repeatable: true }], summary: "Concatenate strings." },
  LEN: { name: "LEN", params: [{ name: "text" }], summary: "Number of characters." },
  UPPER: { name: "UPPER", params: [{ name: "text" }], summary: "Uppercase a string." },
  LOWER: { name: "LOWER", params: [{ name: "text" }], summary: "Lowercase a string." },
  SEQUENCE: { name: "SEQUENCE", params: [{ name: "rows" }, { name: "cols", optional: true }, { name: "start", optional: true }, { name: "step", optional: true }], summary: "rows×cols array of consecutive numbers. Spills." },
  TRANSPOSE: { name: "TRANSPOSE", params: [{ name: "array" }], summary: "Flip rows and columns. Spills." },
  FILTER: { name: "FILTER", params: [{ name: "array" }, { name: "condition" }], summary: "Rows where the condition is truthy. Spills." },
  SORT: { name: "SORT", params: [{ name: "array" }, { name: "sort_column", optional: true }, { name: "ascending", optional: true }], summary: "Sorted array. Spills." },
  UNIQUE: { name: "UNIQUE", params: [{ name: "array" }], summary: "Unique rows of an array. Spills." },
};

const FUNCTION_ALIASES: Record<string, string> = { AVG: "AVERAGE", MEAN: "AVERAGE" };

export function lookupFunction(name: string): FnInfo | null {
  const upper = name.toUpperCase();
  return FUNCTION_CATALOG[FUNCTION_ALIASES[upper] ?? upper] ?? null;
}

export function listFunctionNames(): string[] {
  return Object.keys(FUNCTION_CATALOG);
}

export function isFunctionName(name: string): boolean {
  return lookupFunction(name) !== null;
}

// ── getCallAtCursor (text scan; engine eventually owns this) ──

export interface CallAtCursor {
  name: string;
  argIndex: number;
  argsStart: number;
  argsEnd: number;
}

export function getCallAtCursor(text: string, cursor: number): CallAtCursor | null {
  if (!text.startsWith("=")) return null;
  if (cursor < 1) return null;
  interface Frame { name: string | null; argsStart: number; argIndex: number; depthAtOpen: number }
  const stack: Frame[] = [];
  let inString = false;
  let stringChar = "";
  const end = Math.min(cursor, text.length);
  let i = 1;
  while (i < end) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\" && i + 1 < end) { i += 2; continue; }
      if (ch === stringChar) inString = false;
      i++; continue;
    }
    if (ch === '"' || ch === "'") { inString = true; stringChar = ch; i++; continue; }
    if (ch === "(") {
      let nameEnd = i;
      while (nameEnd > 1 && /\s/.test(text[nameEnd - 1])) nameEnd--;
      let nameStart = nameEnd;
      while (nameStart > 1 && /[A-Za-z0-9_]/.test(text[nameStart - 1])) nameStart--;
      const rawName =
        nameStart < nameEnd && /[A-Za-z_]/.test(text[nameStart])
          ? text.slice(nameStart, nameEnd)
          : null;
      stack.push({ name: rawName, argsStart: i + 1, argIndex: 0, depthAtOpen: stack.length + 1 });
      i++; continue;
    }
    if (ch === ")") { if (stack.length > 0) stack.pop(); i++; continue; }
    if (ch === "," && stack.length > 0) { stack[stack.length - 1].argIndex++; i++; continue; }
    i++;
  }
  let namedIdx = -1;
  for (let k = stack.length - 1; k >= 0; k--) {
    if (stack[k].name) { namedIdx = k; break; }
  }
  if (namedIdx === -1) return null;
  const frame = stack[namedIdx];
  let toClose = stack.length - namedIdx;
  let argsEnd = -1;
  let inString2 = false;
  let stringChar2 = "";
  let depth = 0;
  let j = cursor;
  while (j < text.length) {
    const ch = text[j];
    if (inString2) {
      if (ch === "\\" && j + 1 < text.length) { j += 2; continue; }
      if (ch === stringChar2) inString2 = false;
      j++; continue;
    }
    if (ch === '"' || ch === "'") { inString2 = true; stringChar2 = ch; j++; continue; }
    if (ch === "(") { depth++; j++; continue; }
    if (ch === ")") {
      if (depth > 0) depth--;
      else { toClose--; if (toClose === 0) { argsEnd = j; break; } }
      j++; continue;
    }
    j++;
  }
  return { name: frame.name as string, argIndex: frame.argIndex, argsStart: frame.argsStart, argsEnd };
}

export function extractFormulaRefs(formula: string): FormulaRef[] {
  if (!formula.startsWith("=")) return [];
  try {
    const rustRefs: RustRef[] = JSON.parse(WasmSheet.extract_refs(formula));
    let cellRefIdx = 0;
    return rustRefs.map((r) => {
      const kind: FormulaRefKind = r.kind ?? "cell";
      const color = kind === "name" ? NAME_REF_COLOR : getRefColor(cellRefIdx++);
      return { start: r.start, end: r.end, text: r.text, kind, cells: r.cells, color };
    });
  } catch {
    return [];
  }
}

function expandRect(
  startCol: number,
  endCol: number,
  startRow: number,
  endRow: number,
  maxCol: number,
  maxRow: number,
): string[] {
  const c0 = Math.max(0, Math.min(maxCol, startCol));
  const c1 = Math.max(0, Math.min(maxCol, endCol));
  const r0 = Math.max(1, Math.min(maxRow, startRow));
  const r1 = Math.max(1, Math.min(maxRow, endRow));
  const cells: string[] = [];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) cells.push(`${indexToCol(c)}${r}`);
  }
  return cells;
}

export function expandRefCells(
  ref: FormulaRef,
  nameDefs: Map<string, string>,
  maxCol: number,
  maxRow: number,
): string[] {
  if (ref.kind === "cell" || ref.kind === "range") return ref.cells;
  if (ref.kind === "whole_column") {
    const p = parseRange(ref.text);
    if (!p) return [];
    return expandRect(p.start.col, p.end_col, 1, maxRow, maxCol, maxRow);
  }
  if (ref.kind === "whole_row") {
    const m = ref.text.match(/^(\d+):(\d+)$/);
    if (!m) return [];
    const r1 = parseInt(m[1], 10);
    const r2 = parseInt(m[2], 10);
    return expandRect(0, maxCol, Math.min(r1, r2), Math.max(r1, r2), maxCol, maxRow);
  }
  if (ref.kind === "spill") {
    const anchor = ref.cells[0];
    if (!anchor) return [];
    const region = spillAt(anchor);
    if (!region) return [anchor];
    const parsed = parseCellIdRaw(anchor);
    if (!parsed) return [anchor];
    const col0 = parsed.col;
    const row0 = parsed.row + 1;
    return expandRect(col0, col0 + region.cols - 1, row0, row0 + region.rows - 1, maxCol, maxRow);
  }
  if (ref.kind === "name") {
    const def = nameDefs.get(ref.text.toUpperCase());
    if (!def) return [];
    const body = (def.startsWith("=") ? def.slice(1) : def).trim();
    const p = parseRange(body);
    if (p) {
      const startRow = p.start.row + 1;
      const endRow = p.end_row != null ? p.end_row + 1 : maxRow;
      return expandRect(p.start.col, p.end_col, startRow, endRow, maxCol, maxRow);
    }
    const mRow = body.match(/^(\d+):(\d+)$/);
    if (mRow) {
      const r1 = parseInt(mRow[1], 10);
      const r2 = parseInt(mRow[2], 10);
      return expandRect(0, maxCol, Math.min(r1, r2), Math.max(r1, r2), maxCol, maxRow);
    }
    const inner = extractFormulaRefs("=" + body);
    if (inner.length === 1 && inner[0].kind === "cell") return inner[0].cells;
    return [];
  }
  return [];
}

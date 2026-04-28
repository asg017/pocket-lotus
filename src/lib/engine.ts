/**
 * Slim wrapper around the Rust WASM spreadsheet engine.
 * Single-engine, no host pins, no named ranges — see datasette-sheets'
 * engine.ts for the larger surface this is trimmed from.
 */
import { WasmSheet } from "../../vendor/lotus-wasm/lotus_wasm.js";
import type { CellValue } from "./spreadsheet/types";

let sheet: WasmSheet | null = null;

function getEngine(): WasmSheet {
  if (!sheet) sheet = new WasmSheet();
  return sheet;
}

/** Throw away the live engine. Call on workbook switch. */
export function resetEngine(): void {
  sheet = new WasmSheet();
}

/** Apply changes and return all computed values keyed by cell id. */
export function setAndRecalculate(
  changes: [string, string][],
): Map<string, CellValue> {
  const engine = getEngine();
  if (changes.length > 0) engine.set_cells(JSON.stringify(changes));
  return typedMap(engine.get_all_typed());
}

/** Replace the engine's contents wholesale. */
export function loadIntoEngine(
  cellEntries: [string, string][],
): Map<string, CellValue> {
  sheet = new WasmSheet();
  if (cellEntries.length > 0) sheet.set_cells(JSON.stringify(cellEntries));
  return typedMap(sheet.get_all_typed());
}

const NUMERIC_LITERAL_RE = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function coerceTypedValue(v: unknown): CellValue {
  if (typeof v === "string") {
    if (NUMERIC_LITERAL_RE.test(v)) {
      const n = parseFloat(v);
      if (Number.isFinite(n)) return n;
    }
    return v;
  }
  if (v === null || typeof v === "number" || typeof v === "boolean") return v;
  return String(v);
}

function typedMap(obj: unknown): Map<string, CellValue> {
  const out = new Map<string, CellValue>();
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      out.set(k, coerceTypedValue(v));
    }
  }
  return out;
}

// ── Spill region (rare in our v1, but kept so ref expansion works) ─

export interface SpillRegion { rows: number; cols: number }

export function spillAt(cellId: string): SpillRegion | null {
  try {
    return JSON.parse(getEngine().spill_at(cellId)) as SpillRegion | null;
  } catch {
    return null;
  }
}

// ── Coordinate helpers (delegate to engine) ────────────────────────

export function indexToCol(index: number): string {
  return WasmSheet.index_to_col(index);
}

export function colToIndex(letters: string): number {
  return WasmSheet.col_to_index(letters);
}

export function cellId(row: number, col: number): string {
  return WasmSheet.cell_id(row, col);
}

export function parseCellIdRaw(
  input: string,
): { row: number; col: number } | null {
  try {
    return JSON.parse(WasmSheet.parse_cell_id(input)) as {
      row: number;
      col: number;
    };
  } catch {
    return null;
  }
}

// ── Formula utilities exposed for ref colouring + paste ────────────

export interface ParsedRange {
  start: { row: number; col: number };
  end_col: number;
  end_row: number | null;
  unbounded: boolean;
  normalized: string;
}

export function parseRange(input: string): ParsedRange | null {
  try {
    return JSON.parse(WasmSheet.parse_range(input)) as ParsedRange;
  } catch {
    return null;
  }
}

export function shiftFormulaRefs(
  formula: string,
  dRow: number,
  dCol: number,
  maxRow: number,
  maxCol: number,
): string {
  try {
    return WasmSheet.shift_formula_refs(formula, dRow, dCol, maxRow, maxCol);
  } catch {
    return formula;
  }
}

// ── Autocomplete + signature help (formula edit features) ──────────

export interface CompletionItem {
  kind: "function" | "name";
  label: string;
  insert: string;
  detail?: string;
  documentation?: string;
}

export interface CompletionResult {
  replace_start: number;
  replace_end: number;
  items: CompletionItem[];
}

export function complete(formula: string, cursor: number): CompletionResult {
  try {
    return JSON.parse(getEngine().complete(formula, cursor)) as CompletionResult;
  } catch {
    return { replace_start: cursor, replace_end: cursor, items: [] };
  }
}

export interface FunctionInfo {
  name: string;
  params: { name: string; optional?: boolean; variadic?: boolean }[];
  summary?: string;
}

export function signatureHelp(
  formula: string,
  cursor: number,
): { function: FunctionInfo; active_param: number } | null {
  try {
    return JSON.parse(WasmSheet.signature_help(formula, cursor)) as {
      function: FunctionInfo;
      active_param: number;
    } | null;
  } catch {
    return null;
  }
}

export interface FormulaToken {
  start: number;
  end: number;
  kind:
    | "number"
    | "string"
    | "cell_ref"
    | "range"
    | "name"
    | "function"
    | "operator"
    | "paren"
    | "comma"
    | "whitespace"
    | "unknown";
}

export function formulaTokens(formula: string): FormulaToken[] {
  try {
    return JSON.parse(WasmSheet.formula_tokens(formula)) as FormulaToken[];
  } catch {
    return [];
  }
}

export interface ExtractedRef {
  start: number;
  end: number;
  text: string;
  kind: "cell" | "range" | "whole_column" | "whole_row" | "name";
  cells: string[];
}

export function extractRefs(formula: string): ExtractedRef[] {
  try {
    return JSON.parse(WasmSheet.extract_refs(formula)) as ExtractedRef[];
  } catch {
    return [];
  }
}

/**
 * Cell store + selection + navigation + undo/redo.
 *
 * Slimmed from datasette-sheets's monolith — no per-cell signal
 * optimization (the grid is 26x100, cheap enough), no spill/SQL/pins,
 * no remote presence, no clipboard re-export (lives in ./clipboard).
 */
import { writable, derived, get } from "svelte/store";
import type {
  CellData,
  CellFormat,
  CellId,
  CellValue,
} from "../spreadsheet/types";
import { createDefaultFormat } from "../spreadsheet/formatter";
import {
  cellId,
  indexToCol,
  loadIntoEngine,
  parseCellIdRaw,
  resetEngine,
  setAndRecalculate,
} from "../engine";
import { COLUMNS, ROWS } from "./columnWidths";

export { COLUMNS, ROWS, columnWidths, setColumnWidth, resetColumnWidths } from "./columnWidths";

// ── Cell writable ─────────────────────────────────────────────────

export const cellsWritable = writable<Map<CellId, CellData>>(new Map());

function isErrorValue(val: CellValue): val is string {
  return typeof val === "string" && val.startsWith("#");
}

function mergeComputedIntoCells(
  newCells: Map<CellId, CellData>,
  computed: Map<string, CellValue>,
): void {
  for (const [id, cell] of newCells) {
    const val = computed.get(id);
    let nextComputed: CellValue;
    let nextError: string | null;
    if (val !== undefined) {
      nextComputed = val;
      nextError = isErrorValue(val) ? val : null;
    } else {
      nextComputed = cell.rawValue || null;
      nextError = null;
    }
    if (nextComputed !== cell.computedValue || nextError !== cell.error) {
      newCells.set(id, { ...cell, computedValue: nextComputed, error: nextError });
    }
  }
}

function markFormulaErrors(
  newCells: Map<CellId, CellData>,
  errMsg: string,
): void {
  for (const [id, cell] of newCells) {
    if (!cell.formula) continue;
    if (cell.computedValue !== null || cell.error !== errMsg) {
      newCells.set(id, { ...cell, computedValue: null, error: errMsg });
    }
  }
}

function reloadIntoEngineAndMerge(newCells: Map<CellId, CellData>): void {
  const entries: [string, string][] = [];
  for (const [id, cell] of newCells) {
    if (cell.rawValue) entries.push([id, cell.rawValue]);
  }
  try {
    const computed = loadIntoEngine(entries);
    mergeComputedIntoCells(newCells, computed);
  } catch (e) {
    markFormulaErrors(newCells, e instanceof Error ? e.message : "Error");
  }
}

function getCell(id: CellId): CellData | undefined {
  return get(cellsWritable).get(id);
}

function setCellValue(id: CellId, rawValue: string): void {
  cellsWritable.update((map) => {
    const next = new Map(map);
    const existing = next.get(id);
    next.set(id, {
      rawValue,
      computedValue: null,
      formula: rawValue.startsWith("=") ? rawValue : null,
      format: existing?.format ?? createDefaultFormat(),
      error: null,
    });
    try {
      const computed = setAndRecalculate([[id, rawValue]]);
      mergeComputedIntoCells(next, computed);
    } catch (e) {
      markFormulaErrors(next, e instanceof Error ? e.message : "Error");
    }
    return next;
  });
}

function setCellValueBatch(changes: [CellId, string][]): void {
  cellsWritable.update((map) => {
    const next = new Map(map);
    for (const [id, rawValue] of changes) {
      const existing = next.get(id);
      next.set(id, {
        rawValue,
        computedValue: null,
        formula: rawValue.startsWith("=") ? rawValue : null,
        format: existing?.format ?? createDefaultFormat(),
        error: null,
      });
    }
    try {
      const computed = setAndRecalculate(changes.map(([id, raw]) => [id, raw]));
      mergeComputedIntoCells(next, computed);
    } catch (e) {
      markFormulaErrors(next, e instanceof Error ? e.message : "Error");
    }
    return next;
  });
}

function setCellFormat(id: CellId, format: Partial<CellFormat>): void {
  cellsWritable.update((map) => {
    const next = new Map(map);
    const existing = next.get(id);
    if (existing) {
      next.set(id, { ...existing, format: { ...existing.format, ...format } });
    } else {
      next.set(id, {
        rawValue: "",
        computedValue: null,
        formula: null,
        format: { ...createDefaultFormat(), ...format },
        error: null,
      });
    }
    return next;
  });
}

function resetCellFormat(id: CellId): void {
  cellsWritable.update((map) => {
    const existing = map.get(id);
    if (!existing) return map;
    const next = new Map(map);
    next.set(id, { ...existing, format: createDefaultFormat() });
    return next;
  });
}

function replaceAndRecalculate(map: Map<CellId, CellData>): void {
  cellsWritable.update(() => {
    const next = new Map(map);
    reloadIntoEngineAndMerge(next);
    return next;
  });
}

function clearCells(): void {
  cellsWritable.set(new Map());
  resetEngine();
}

/** Facade kept compatible with datasette-sheets's `cells.foo()` shape. */
export const cells = {
  subscribe: cellsWritable.subscribe,
  set: cellsWritable.set,
  update: cellsWritable.update,
  getCell,
  setCellValue,
  setCellValueBatch,
  setCellFormat,
  resetCellFormat,
  replaceAndRecalculate,
  clear: clearCells,
};

// ── Selection ─────────────────────────────────────────────────────

export const selectedCell = writable<CellId | null>(null);
export const editingCell = writable<CellId | null>(null);
export const editValue = writable<string>("");
export const selectionAnchor = writable<CellId | null>(null);
export const selectionFarEdge = writable<CellId | null>(null);
export const selectedCells = writable<Set<CellId>>(new Set());
export const isDragging = writable<boolean>(false);

// Map cellId → ref colour while editing a formula
export const formulaRefColors = writable<Map<CellId, string>>(new Map());
export const formulaInOpenCall = writable<boolean>(false);

export function selectSingle(id: CellId) {
  selectedCell.set(id);
  selectionAnchor.set(id);
  selectionFarEdge.set(id);
  selectedCells.set(new Set([id]));
}

export function selectToggle(id: CellId) {
  selectedCell.set(id);
  selectedCells.update((s) => {
    const next = new Set(s);
    if (next.has(id)) {
      next.delete(id);
      if (next.size > 0) selectedCell.set([...next][next.size - 1]);
    } else {
      next.add(id);
    }
    return next;
  });
}

export function cellsInRange(from: CellId, to: CellId): CellId[] {
  const a = parseCellId(from);
  const b = parseCellId(to);
  const minCol = Math.min(a.colIndex, b.colIndex);
  const maxCol = Math.max(a.colIndex, b.colIndex);
  const minRow = Math.min(a.row, b.row);
  const maxRow = Math.max(a.row, b.row);
  const out: CellId[] = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) out.push(cellIdFromCoords(c, r));
  }
  return out;
}

export function selectRange(target: CellId, opts?: { keepActive?: boolean }) {
  const anchor = get(selectionAnchor);
  if (!anchor) {
    selectSingle(target);
    return;
  }
  if (!opts?.keepActive) selectedCell.set(target);
  selectionFarEdge.set(target);
  selectedCells.set(new Set(cellsInRange(anchor, target)));
}

export const selectionStats = derived(
  [selectedCells, cellsWritable],
  ([$selected, $cells]) => {
    if ($selected.size <= 1) return null;
    const numbers: number[] = [];
    for (const id of $selected) {
      const cell = $cells.get(id);
      const v = cell?.computedValue;
      if (typeof v === "number") numbers.push(v);
    }
    if (numbers.length === 0) return null;
    const sum = numbers.reduce((a, b) => a + b, 0);
    return {
      sum,
      average: sum / numbers.length,
      count: numbers.length,
      min: Math.min(...numbers),
      max: Math.max(...numbers),
    };
  },
);

// ── A1 ↔ (row, col) helpers ───────────────────────────────────────

export function parseCellId(id: CellId) {
  const parsed = parseCellIdRaw(id) ?? { row: 0, col: 0 };
  return {
    col: indexToCol(parsed.col),
    row: parsed.row + 1,
    colIndex: parsed.col,
  };
}

export function cellIdFromCoords(colIndex: number, row: number): CellId {
  const c = Math.max(0, Math.min(COLUMNS.length - 1, colIndex));
  const r = Math.max(1, Math.min(ROWS[ROWS.length - 1], row));
  return cellId(r - 1, c) as CellId;
}

export function rangeNameFor(ids: Iterable<CellId>): string | null {
  let minRow = Infinity, maxRow = -Infinity, minCol = Infinity, maxCol = -Infinity;
  let any = false;
  for (const id of ids) {
    const { row, colIndex } = parseCellId(id);
    if (colIndex === -1) continue;
    any = true;
    if (row < minRow) minRow = row;
    if (row > maxRow) maxRow = row;
    if (colIndex < minCol) minCol = colIndex;
    if (colIndex > maxCol) maxCol = colIndex;
  }
  if (!any) return null;
  const tl = cellIdFromCoords(minCol, minRow);
  if (minRow === maxRow && minCol === maxCol) return tl;
  const br = cellIdFromCoords(maxCol, maxRow);
  return `${tl}:${br}`;
}

const NAV_STEP: Record<"up" | "down" | "left" | "right", { dc: number; dr: number }> = {
  up: { dc: 0, dr: -1 },
  down: { dc: 0, dr: 1 },
  left: { dc: -1, dr: 0 },
  right: { dc: 1, dr: 0 },
};

export function navigate(
  id: CellId,
  direction: "up" | "down" | "left" | "right",
  meta = false,
): CellId {
  const { colIndex, row } = parseCellId(id);
  if (!meta) {
    const { dc, dr } = NAV_STEP[direction];
    return cellIdFromCoords(colIndex + dc, row + dr);
  }
  const { dc, dr } = NAV_STEP[direction];
  const maxCol = COLUMNS.length - 1;
  const maxRow = ROWS[ROWS.length - 1];
  const inBounds = (c: number, r: number) =>
    c >= 0 && c <= maxCol && r >= 1 && r <= maxRow;
  const isNonEmpty = (c: number, r: number) => {
    const cell = getCell(cellIdFromCoords(c, r));
    return !!(cell?.rawValue && String(cell.rawValue).trim() !== "");
  };
  if (!inBounds(colIndex + dc, row + dr)) return id;
  const currentFilled = isNonEmpty(colIndex, row);
  const neighbourFilled = isNonEmpty(colIndex + dc, row + dr);
  let c = colIndex + dc;
  let r = row + dr;
  if (currentFilled && neighbourFilled) {
    while (inBounds(c + dc, r + dr) && isNonEmpty(c + dc, r + dr)) {
      c += dc; r += dr;
    }
    return cellIdFromCoords(c, r);
  }
  while (inBounds(c, r) && !isNonEmpty(c, r)) { c += dc; r += dr; }
  if (!inBounds(c, r)) {
    const edgeCol = dc > 0 ? maxCol : dc < 0 ? 0 : colIndex;
    const edgeRow = dr > 0 ? maxRow : dr < 0 ? 1 : row;
    return cellIdFromCoords(edgeCol, edgeRow);
  }
  return cellIdFromCoords(c, r);
}

// ── Undo / redo (in-memory, capped) ───────────────────────────────

type CellSnapshot = Map<CellId, { rawValue: string; format: CellFormat }>;
interface UndoFrame { cells: CellSnapshot }
const MAX_UNDO = 50;
const undoStack: UndoFrame[] = [];
const redoStack: UndoFrame[] = [];

function snapshot(): UndoFrame {
  const map = get(cellsWritable);
  const snap: CellSnapshot = new Map();
  for (const [id, cell] of map) {
    snap.set(id, { rawValue: cell.rawValue, format: { ...cell.format } });
  }
  return { cells: snap };
}

function restore(frame: UndoFrame): void {
  const map = new Map<CellId, CellData>();
  for (const [id, data] of frame.cells) {
    map.set(id, {
      rawValue: data.rawValue,
      computedValue: null,
      formula: data.rawValue.startsWith("=") ? data.rawValue : null,
      format: { ...data.format },
      error: null,
    });
  }
  cells.replaceAndRecalculate(map);
}

export function pushUndo() {
  undoStack.push(snapshot());
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack.length = 0;
}

export function undo() {
  if (undoStack.length === 0) return;
  redoStack.push(snapshot());
  restore(undoStack.pop()!);
}

export function redo() {
  if (redoStack.length === 0) return;
  undoStack.push(snapshot());
  restore(redoStack.pop()!);
}

export function canUndo() { return undoStack.length > 0; }
export function canRedo() { return redoStack.length > 0; }
export function clearUndoHistory() { undoStack.length = 0; redoStack.length = 0; }

export function getCellDisplayValue(id: CellId): string {
  const cell = getCell(id);
  if (!cell) return "";
  if (cell.error) return cell.error;
  if (cell.computedValue === null) return "";
  if (typeof cell.computedValue === "boolean") return cell.computedValue ? "TRUE" : "FALSE";
  return String(cell.computedValue);
}

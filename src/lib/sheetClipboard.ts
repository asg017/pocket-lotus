/**
 * Document-level clipboard pipeline.
 *
 * - handleCopy / handleCut / handlePaste are document listeners
 *   driven by ClipboardEvent.
 * - applyClipboardGrid is the shared paste apply: relative-ref shift
 *   when the source is intra-app, single-source-fill across selections.
 * - cut consumes the clipboard mark on paste (clears unfilled source
 *   cells); copy leaves it alone so you can paste again.
 */
import { get } from "svelte/store";
import { shiftFormulaRefs } from "./engine";
import {
  buildCopyPayload,
  parseClipboardData,
  type ClipboardCell,
  type CopyCell,
  type ParsedClipboard,
} from "./clipboard";
import { formatValue } from "./spreadsheet/formatter";
import {
  cells,
  cellsWritable,
  COLUMNS,
  ROWS,
  selectedCell,
  selectedCells,
  editingCell,
  parseCellId,
  cellIdFromCoords,
  pushUndo,
} from "./stores/spreadsheet";
import {
  clipboardRange,
  clipboardMode,
  markCopyRange,
  markCutRange,
  clearClipboardMark,
} from "./stores/clipboard";
import { markCellDirty, flushSave } from "./stores/persistence";
import type { CellId, CellFormat } from "./spreadsheet/types";

export function buildClipboardPayload(): { html: string; text: string } | null {
  if (get(editingCell) !== null) return null;
  const sel = get(selectedCells);
  if (sel.size === 0) return null;

  let minCol = Infinity, maxCol = -Infinity, minRow = Infinity, maxRow = -Infinity;
  for (const id of sel) {
    const { colIndex, row } = parseCellId(id);
    if (colIndex < minCol) minCol = colIndex;
    if (colIndex > maxCol) maxCol = colIndex;
    if (row < minRow) minRow = row;
    if (row > maxRow) maxRow = row;
  }

  const cellMap = get(cellsWritable);
  const grid: CopyCell[][] = [];
  for (let r = minRow; r <= maxRow; r++) {
    const row: CopyCell[] = [];
    for (let c = minCol; c <= maxCol; c++) {
      const cell = cellMap.get(cellIdFromCoords(c, r));
      if (!cell) {
        row.push({ value: "" });
        continue;
      }
      const value = cell.error ?? formatValue(cell.computedValue, cell.format);
      const isFormula = cell.rawValue?.startsWith("=") ?? false;
      row.push({
        value,
        bold: cell.format.bold || undefined,
        italic: cell.format.italic || undefined,
        underline: cell.format.underline || undefined,
        strikethrough: cell.format.strikethrough || undefined,
        textColor: cell.format.textColor,
        fillColor: cell.format.fillColor,
        hAlign: cell.format.hAlign,
        numeric: typeof cell.computedValue === "number" || undefined,
        formula: isFormula ? cell.rawValue : undefined,
      });
    }
    grid.push(row);
  }

  const sourceAnchor = cellIdFromCoords(minCol, minRow);
  return buildCopyPayload(grid, sourceAnchor);
}

function applyPastedFormat(targetId: CellId, item: ClipboardCell): void {
  const partial: Partial<CellFormat> = {};
  if (item.bold) partial.bold = true;
  if (item.italic) partial.italic = true;
  if (item.underline) partial.underline = true;
  if (item.strikethrough) partial.strikethrough = true;
  if (item.textColor) partial.textColor = item.textColor;
  if (item.fillColor) partial.fillColor = item.fillColor;
  if (item.hAlign) partial.hAlign = item.hAlign;
  if (Object.keys(partial).length > 0) cells.setCellFormat(targetId, partial);
}

export function applyClipboardGrid(parsed: ParsedClipboard): void {
  const anchor = get(selectedCell);
  const { grid, sourceAnchor } = parsed;
  if (!anchor || grid.length === 0) return;

  pushUndo();

  const maxRow = ROWS[ROWS.length - 1];
  const maxCol = COLUMNS.length;

  const sel = get(selectedCells);
  const isSingleSourceFill = grid.length === 1 && grid[0].length === 1 && sel.size > 1;

  const pasted = new Set<CellId>();

  if (isSingleSourceFill) {
    const item = grid[0][0];
    const src = sourceAnchor ? parseCellId(sourceAnchor as CellId) : null;
    for (const targetId of sel) {
      const { colIndex: tCol, row: tRow } = parseCellId(targetId);
      const value =
        item.formula && src
          ? shiftFormulaRefs(item.formula, tRow - src.row, tCol - src.colIndex, maxRow, maxCol)
          : item.value;
      markCellDirty(targetId);
      cells.setCellValue(targetId, value);
      applyPastedFormat(targetId, item);
      pasted.add(targetId);
    }
  } else {
    const { colIndex: startCol, row: startRow } = parseCellId(anchor);
    let dRow = 0, dCol = 0;
    if (sourceAnchor) {
      const src = parseCellId(sourceAnchor as CellId);
      dRow = startRow - src.row;
      dCol = startCol - src.colIndex;
    }
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        const targetId = cellIdFromCoords(startCol + c, startRow + r);
        const item = grid[r][c];
        markCellDirty(targetId);
        const value =
          item.formula && sourceAnchor
            ? shiftFormulaRefs(item.formula, dRow, dCol, maxRow, maxCol)
            : item.value;
        cells.setCellValue(targetId, value);
        applyPastedFormat(targetId, item);
        pasted.add(targetId);
      }
    }
  }

  // After the paste, expand the selection to the rectangle we just
  // wrote so the user can immediately Cmd+C the result, see the
  // marching-ants source, etc.
  if (!isSingleSourceFill && pasted.size > 1) {
    // selection expansion deliberately omitted in v1 — most users
    // only care about the single-cell-pastes-to-many shape.
  }

  if (get(clipboardMode) === "cut") {
    for (const id of get(clipboardRange)) {
      if (pasted.has(id)) continue;
      markCellDirty(id);
      cells.setCellValue(id, "");
    }
    clearClipboardMark();
  }
  void flushSave();
}

/** Filter: does this event's focus look like the grid (so we should hijack)? */
function shouldIntercept(): boolean {
  if (get(editingCell) !== null) return false;
  const active = document.activeElement as HTMLElement | null;
  // If an <input> / <textarea> outside the grid is focused (e.g. the
  // workbook rename input or formula bar), let the browser handle the
  // event natively.
  if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
    return false;
  }
  return true;
}

function writeSelectionToClipboard(e: ClipboardEvent): boolean {
  if (!e.clipboardData) return false;
  const payload = buildClipboardPayload();
  if (!payload) return false;
  e.clipboardData.setData("text/html", payload.html);
  e.clipboardData.setData("text/plain", payload.text);
  e.preventDefault();
  return true;
}

export function handleCopy(e: ClipboardEvent): void {
  if (!shouldIntercept()) return;
  if (!writeSelectionToClipboard(e)) return;
  markCopyRange(get(selectedCells));
}

export function handleCut(e: ClipboardEvent): void {
  if (!shouldIntercept()) return;
  if (!writeSelectionToClipboard(e)) return;
  markCutRange(get(selectedCells));
}

export function handlePaste(e: ClipboardEvent): void {
  if (!shouldIntercept()) return;
  if (!e.clipboardData) return;
  if (!get(selectedCell)) return;
  const parsed = parseClipboardData(e.clipboardData);
  if (parsed.grid.length === 0) return;
  e.preventDefault();
  applyClipboardGrid(parsed);
}

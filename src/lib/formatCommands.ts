/**
 * Shared format-mutation helpers — push undo + mark dirty + apply.
 * Consumed by Toolbar and the keymap.
 */
import { get } from "svelte/store";
import {
  cells,
  selectedCell,
  selectedCells,
  pushUndo,
} from "./stores/spreadsheet";
import { markCellDirty } from "./stores/persistence";
import type { CellFormat, CellId } from "./spreadsheet/types";

function targets(): CellId[] {
  const sel = get(selectedCells);
  if (sel.size > 0) return [...sel];
  const active = get(selectedCell);
  return active ? [active] : [];
}

export function applyFormat(partial: Partial<CellFormat>): void {
  const ts = targets();
  if (ts.length === 0) return;
  pushUndo();
  for (const id of ts) {
    markCellDirty(id);
    cells.setCellFormat(id, partial);
  }
}

export function toggleFormatFlag(
  flag: "bold" | "italic" | "underline" | "strikethrough",
): void {
  const ts = targets();
  if (ts.length === 0) return;
  const active = get(selectedCell);
  const activeCell = active ? cells.getCell(active) : undefined;
  const newValue = !activeCell?.format[flag];
  pushUndo();
  for (const id of ts) {
    markCellDirty(id);
    cells.setCellFormat(id, { [flag]: newValue });
  }
}

export function clearAllFormat(): void {
  const ts = targets();
  if (ts.length === 0) return;
  pushUndo();
  for (const id of ts) {
    markCellDirty(id);
    cells.resetCellFormat(id);
  }
}

export function clearSelectedCells(): void {
  const ts = targets();
  if (ts.length === 0) return;
  pushUndo();
  const changes: [CellId, string][] = ts.map((id) => [id, ""]);
  for (const id of ts) markCellDirty(id);
  cells.setCellValueBatch(changes);
}

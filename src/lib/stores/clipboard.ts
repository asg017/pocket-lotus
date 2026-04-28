import { writable, derived } from "svelte/store";
import type { CellId } from "../spreadsheet/types";
import { parseCellIdRaw } from "../engine";

export const clipboardRange = writable<Set<CellId>>(new Set());
export type ClipboardMode = "copy" | "cut" | null;
export const clipboardMode = writable<ClipboardMode>(null);

export const clipboardBounds = derived(clipboardRange, ($mark) => {
  if ($mark.size === 0) return null;
  let minRow = Infinity, maxRow = -Infinity, minCol = Infinity, maxCol = -Infinity;
  for (const id of $mark) {
    const parsed = parseCellIdRaw(id);
    if (!parsed) continue;
    const row = parsed.row + 1;
    const colIndex = parsed.col;
    if (row < minRow) minRow = row;
    if (row > maxRow) maxRow = row;
    if (colIndex < minCol) minCol = colIndex;
    if (colIndex > maxCol) maxCol = colIndex;
  }
  if (minRow === Infinity) return null;
  return { minRow, maxRow, minCol, maxCol };
});

export function markCopyRange(ids: Iterable<CellId>) {
  clipboardRange.set(new Set(ids));
  clipboardMode.set("copy");
}

export function markCutRange(ids: Iterable<CellId>) {
  clipboardRange.set(new Set(ids));
  clipboardMode.set("cut");
}

export function clearClipboardMark() {
  clipboardRange.set(new Set());
  clipboardMode.set(null);
}

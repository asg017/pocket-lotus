import { writable } from "svelte/store";

export const COLUMNS = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J",
  "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T",
  "U", "V", "W", "X", "Y", "Z",
];
export const ROWS = Array.from({ length: 100 }, (_, i) => i + 1);

export const DEFAULT_COL_WIDTH = 100;
export const MIN_COL_WIDTH = 40;

export const columnWidths = writable<Record<string, number>>(
  Object.fromEntries(COLUMNS.map((c) => [c, DEFAULT_COL_WIDTH])),
);

export function setColumnWidth(col: string, width: number) {
  columnWidths.update((w) => ({ ...w, [col]: Math.max(MIN_COL_WIDTH, width) }));
}

export function resetColumnWidths(widths: Record<string, number>) {
  const next: Record<string, number> = {};
  for (const c of COLUMNS) next[c] = widths[c] ?? DEFAULT_COL_WIDTH;
  columnWidths.set(next);
}

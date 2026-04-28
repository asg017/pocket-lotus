/**
 * Pure column-width measurement for the double-click-to-fit gesture.
 * Lifted from datasette-sheets; ``fontSize`` dropped (we don't have
 * that format).
 */
import type { CellData, CellFormat } from "./types";

export const AUTOFIT_MIN_WIDTH = 40;
export const AUTOFIT_VIEWPORT_FRACTION = 0.8;
export const AUTOFIT_HEADER_EXTRA = 14;

export interface AutoFitStyles {
  baseFontSize: string;
  fontFamily: string;
  padX: number;
}

export const AUTOFIT_DEFAULT_STYLES: AutoFitStyles = {
  baseFontSize: "13px",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  padX: 6,
};

export function readAutoFitStyles(
  root: Element | null | undefined,
): AutoFitStyles {
  if (!root) return AUTOFIT_DEFAULT_STYLES;
  const cs = getComputedStyle(root);
  const baseFontSize =
    cs.getPropertyValue("--sheet-font-size").trim() ||
    AUTOFIT_DEFAULT_STYLES.baseFontSize;
  const fontFamily =
    cs.getPropertyValue("--sheet-font").trim() ||
    AUTOFIT_DEFAULT_STYLES.fontFamily;
  const padRaw = parseFloat(cs.getPropertyValue("--sheet-cell-padding-x"));
  const padX = Number.isFinite(padRaw) ? padRaw : AUTOFIT_DEFAULT_STYLES.padX;
  return { baseFontSize, fontFamily, padX };
}

export function composeCellFont(
  format: CellFormat,
  styles: AutoFitStyles,
): string {
  const weight = format.bold ? "700" : "400";
  const style = format.italic ? "italic" : "normal";
  return `${style} ${weight} ${styles.baseFontSize} ${styles.fontFamily}`;
}

export interface MeasureContext {
  font: string;
  measureText(text: string): { width: number };
}

export interface AutoFitOptions {
  rows: readonly number[];
  getCell(cellId: string): CellData | null | undefined;
  formatValue(cell: CellData): string;
  styles?: AutoFitStyles;
  viewportWidth?: number;
  ctx?: MeasureContext;
}

function defaultCanvasContext(): MeasureContext {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return { font: "", measureText: () => ({ width: 0 }) };
  return ctx;
}

export function measureColumnAutoFit(
  col: string,
  opts: AutoFitOptions,
): number {
  const styles = opts.styles ?? AUTOFIT_DEFAULT_STYLES;
  const ctx = opts.ctx ?? defaultCanvasContext();
  const viewportWidth =
    opts.viewportWidth ??
    (typeof window !== "undefined" ? window.innerWidth : Infinity);

  ctx.font = composeCellFont({} as CellFormat, styles);
  const headerWidth =
    ctx.measureText(col).width + 2 * styles.padX + AUTOFIT_HEADER_EXTRA;

  let maxWidth = Math.max(AUTOFIT_MIN_WIDTH, headerWidth);

  for (const row of opts.rows) {
    const cellId = `${col}${row}`;
    const cell = opts.getCell(cellId);
    if (!cell) continue;
    const display = opts.formatValue(cell);
    if (!display) continue;
    ctx.font = composeCellFont(cell.format, styles);
    const textWidth = ctx.measureText(display).width + 2 * styles.padX;
    if (textWidth > maxWidth) maxWidth = textWidth;
  }

  return Math.min(maxWidth, viewportWidth * AUTOFIT_VIEWPORT_FRACTION);
}

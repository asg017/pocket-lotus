export type CellValue = string | number | boolean | null;

export type HAlign = "left" | "center" | "right";

export interface CellFormat {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  textColor?: string;
  fillColor?: string;
  hAlign?: HAlign;
}

export interface CellData {
  rawValue: string;
  computedValue: CellValue;
  formula: string | null;
  format: CellFormat;
  error: string | null;
}

export type CellId = string; // "A1"

export interface CellPosition {
  col: string;
  row: number;
}

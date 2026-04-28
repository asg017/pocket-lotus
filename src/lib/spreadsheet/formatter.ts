import type { CellFormat, CellValue } from "./types";

export function formatValue(value: CellValue, _format: CellFormat): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "string") return value;
  if (typeof value !== "number") return String(value);
  if (Number.isInteger(value)) return value.toString();
  const str = value.toString();
  if (str.length > 12) return value.toPrecision(10);
  return str;
}

export function createDefaultFormat(): CellFormat {
  return {};
}

export function hasNonDefaultFormat(format: CellFormat): boolean {
  return !!(
    format.bold ||
    format.italic ||
    format.underline ||
    format.strikethrough ||
    format.textColor ||
    format.fillColor ||
    format.hAlign
  );
}

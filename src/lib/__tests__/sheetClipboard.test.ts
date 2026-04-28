import { beforeEach, describe, expect, test } from "vitest";
import { get } from "svelte/store";
import {
  applyClipboardGrid,
  buildClipboardPayload,
} from "../sheetClipboard";
import { parseClipboardData } from "../clipboard";
import {
  cells,
  cellsWritable,
  selectedCell,
  selectedCells,
} from "../stores/spreadsheet";
import { clipboardMode, clipboardRange, markCutRange } from "../stores/clipboard";
import type { CellId } from "../spreadsheet/types";

function selectOne(id: CellId) {
  selectedCell.set(id);
  selectedCells.set(new Set([id]));
}

function selectMany(ids: CellId[]) {
  selectedCell.set(ids[0]);
  selectedCells.set(new Set(ids));
}

beforeEach(() => {
  // global setup already clears cells / selection / clipboard
});

describe("buildClipboardPayload", () => {
  test("returns null when nothing selected", () => {
    expect(buildClipboardPayload()).toBeNull();
  });

  test("emits 1×1 html + text for single-cell selection", () => {
    cells.setCellValue("A1", "hello");
    selectOne("A1");
    const p = buildClipboardPayload();
    expect(p).not.toBeNull();
    expect(p!.text).toBe("hello");
    expect(p!.html).toContain('data-sheets-source-anchor="A1"');
  });

  test("formula cell rides on html as data-sheets-formula", () => {
    cells.setCellValue("A1", "5");
    cells.setCellValue("A2", "=A1+10");
    selectMany(["A1", "A2"]);
    const p = buildClipboardPayload()!;
    expect(p.html).toContain('data-sheets-formula="=A1+10"');
    // text/plain stays computed values for clean external paste.
    expect(p.text).toContain("15");
  });

  test("rectangular bounding box covers a non-rectangular selection", () => {
    cells.setCellValue("A1", "a");
    cells.setCellValue("B2", "b");
    selectMany(["A1", "B2"]);
    const { text } = buildClipboardPayload()!;
    // 2x2 box: a, "", "", b
    const rows = text.split("\n");
    expect(rows).toHaveLength(2);
    expect(rows[0].split("\t")).toHaveLength(2);
  });
});

describe("applyClipboardGrid", () => {
  test("paste plain TSV into A1 lays out 2x2", () => {
    selectOne("A1");
    applyClipboardGrid(parseClipboardData(asDt("", "a\tb\nc\td")));
    expect(cells.getCell("A1")?.rawValue).toBe("a");
    expect(cells.getCell("B1")?.rawValue).toBe("b");
    expect(cells.getCell("A2")?.rawValue).toBe("c");
    expect(cells.getCell("B2")?.rawValue).toBe("d");
  });

  test("intra-app paste shifts relative refs by anchor delta", () => {
    cells.setCellValue("A1", "10");
    cells.setCellValue("B1", "20");
    cells.setCellValue("A2", "=A1+B1");
    selectOne("A2");
    const src = buildClipboardPayload()!;
    // Paste at B3 — should land "=B2+C2"
    selectOne("B3");
    applyClipboardGrid(parseClipboardData(asDt(src.html, src.text)));
    expect(cells.getCell("B3")?.rawValue).toBe("=B2+C2");
  });

  test("single-source-fill: 1x1 paste into multi-selection writes each", () => {
    cells.setCellValue("A1", "X");
    selectOne("A1");
    const src = buildClipboardPayload()!;
    selectMany(["B1", "C1", "D1"]);
    applyClipboardGrid(parseClipboardData(asDt(src.html, src.text)));
    expect(cells.getCell("B1")?.rawValue).toBe("X");
    expect(cells.getCell("C1")?.rawValue).toBe("X");
    expect(cells.getCell("D1")?.rawValue).toBe("X");
  });

  test("cut consumes the mark; non-overlapping source cells clear", () => {
    cells.setCellValue("A1", "x");
    cells.setCellValue("A2", "y");
    selectMany(["A1", "A2"]);
    const src = buildClipboardPayload()!;
    markCutRange(get(selectedCells));
    selectOne("C1");
    applyClipboardGrid(parseClipboardData(asDt(src.html, src.text)));
    // Source cleared
    expect(cells.getCell("A1")?.rawValue ?? "").toBe("");
    expect(cells.getCell("A2")?.rawValue ?? "").toBe("");
    // Target written
    expect(cells.getCell("C1")?.rawValue).toBe("x");
    expect(cells.getCell("C2")?.rawValue).toBe("y");
    // Mark cleared
    expect(get(clipboardRange).size).toBe(0);
    expect(get(clipboardMode)).toBeNull();
  });

  test("paste preserves bold formatting from html source", () => {
    cells.setCellValue("A1", "bold");
    cells.setCellFormat("A1", { bold: true });
    selectOne("A1");
    const src = buildClipboardPayload()!;
    selectOne("B1");
    applyClipboardGrid(parseClipboardData(asDt(src.html, src.text)));
    expect(cells.getCell("B1")?.format.bold).toBe(true);
  });
});

function asDt(html: string, text: string): DataTransfer {
  const d = new DataTransfer();
  if (html) d.setData("text/html", html);
  if (text) d.setData("text/plain", text);
  return d;
}

// silence unused-import warnings
void cellsWritable;

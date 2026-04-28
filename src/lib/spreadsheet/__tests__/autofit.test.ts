import { describe, expect, test } from "vitest";
import {
  AUTOFIT_DEFAULT_STYLES,
  AUTOFIT_MIN_WIDTH,
  composeCellFont,
  measureColumnAutoFit,
  type MeasureContext,
} from "../autofit";
import { createDefaultFormat } from "../formatter";
import type { CellData } from "../types";

// Stub canvas context: width = chars × per-char × bold-multiplier.
function makeStub(charPx = 7): MeasureContext {
  let font = "";
  return {
    get font() { return font; },
    set font(v: string) { font = v; },
    measureText(text: string) {
      const bold = font.includes("700");
      const italic = font.startsWith("italic");
      let mul = 1;
      if (bold) mul *= 1.25;
      if (italic) mul *= 1.05;
      return { width: text.length * charPx * mul };
    },
  };
}

function cell(value: string, partial: Partial<CellData["format"]> = {}): CellData {
  return {
    rawValue: value,
    computedValue: value,
    formula: null,
    format: { ...createDefaultFormat(), ...partial },
    error: null,
  };
}

describe("composeCellFont", () => {
  test("default format → '400 13px <family>'", () => {
    const f = composeCellFont(createDefaultFormat(), AUTOFIT_DEFAULT_STYLES);
    expect(f).toContain("normal 400 13px");
  });

  test("bold + italic flags ride into the font shorthand", () => {
    const f = composeCellFont(
      { bold: true, italic: true },
      AUTOFIT_DEFAULT_STYLES,
    );
    expect(f).toContain("italic 700");
  });
});

describe("measureColumnAutoFit", () => {
  test("empty column floors at MIN_WIDTH (or header)", () => {
    const w = measureColumnAutoFit("A", {
      rows: [1, 2, 3],
      getCell: () => undefined,
      formatValue: (c) => String(c.computedValue),
      ctx: makeStub(),
      viewportWidth: 10_000,
    });
    expect(w).toBeGreaterThanOrEqual(AUTOFIT_MIN_WIDTH);
  });

  test("widest cell drives the result", () => {
    const data: Record<string, CellData> = {
      A1: cell("short"),
      A2: cell("a much longer value here"),
    };
    const w = measureColumnAutoFit("A", {
      rows: [1, 2],
      getCell: (id) => data[id],
      formatValue: (c) => String(c.computedValue),
      ctx: makeStub(),
      viewportWidth: 10_000,
    });
    // Stub: 24 chars × 7 px = 168, + 2 × 6 px padding = 180.
    expect(w).toBeGreaterThan(150);
  });

  test("bold cell measures wider than non-bold same text", () => {
    const opts = (bold: boolean) => ({
      rows: [1],
      getCell: () => cell("hello world", bold ? { bold: true } : {}),
      formatValue: (c: CellData) => String(c.computedValue),
      ctx: makeStub(),
      viewportWidth: 10_000,
    });
    const wPlain = measureColumnAutoFit("A", opts(false));
    const wBold = measureColumnAutoFit("A", opts(true));
    expect(wBold).toBeGreaterThan(wPlain);
  });

  test("viewport cap clamps pathological widths", () => {
    const w = measureColumnAutoFit("A", {
      rows: [1],
      getCell: () => cell("x".repeat(10_000)),
      formatValue: (c) => String(c.computedValue),
      ctx: makeStub(),
      viewportWidth: 1000,
    });
    expect(w).toBeLessThanOrEqual(800); // 80% of 1000
  });
});

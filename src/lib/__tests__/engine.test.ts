import { beforeEach, describe, expect, test } from "vitest";
import {
  cellId,
  colToIndex,
  indexToCol,
  loadIntoEngine,
  parseCellIdRaw,
  parseRange,
  resetEngine,
  setAndRecalculate,
  shiftFormulaRefs,
} from "../engine";

beforeEach(() => resetEngine());

describe("engine — set + recalc", () => {
  test("scalar values round-trip as native JS types", () => {
    const out = setAndRecalculate([
      ["A1", "42"],
      ["B1", "hello"],
      ["C1", "TRUE"],
    ]);
    expect(out.get("A1")).toBe(42);
    expect(out.get("B1")).toBe("hello");
    expect(out.get("C1")).toBe(true);
  });

  test("formula referencing scalars evaluates", () => {
    const out = setAndRecalculate([
      ["A1", "10"],
      ["A2", "32"],
      ["A3", "=A1+A2"],
    ]);
    expect(out.get("A3")).toBe(42);
  });

  test("loadIntoEngine wipes prior state", () => {
    setAndRecalculate([["A1", "1"]]);
    const out = loadIntoEngine([["B1", "99"]]);
    expect(out.get("A1")).toBeUndefined();
    expect(out.get("B1")).toBe(99);
  });

  test("circular ref throws from the engine", () => {
    expect(() =>
      setAndRecalculate([
        ["A1", "=B1"],
        ["B1", "=A1"],
      ]),
    ).toThrow(/CIRCULAR/i);
  });
});

describe("engine — coordinate helpers", () => {
  test("indexToCol / colToIndex round-trip", () => {
    expect(indexToCol(0)).toBe("A");
    expect(indexToCol(25)).toBe("Z");
    expect(indexToCol(26)).toBe("AA");
    expect(colToIndex("A")).toBe(0);
    expect(colToIndex("AA")).toBe(26);
  });

  test("cellId builds A1 from (0, 0)", () => {
    expect(cellId(0, 0)).toBe("A1");
    expect(cellId(11, 1)).toBe("B12");
  });

  test("parseCellIdRaw returns null for garbage", () => {
    expect(parseCellIdRaw("not-a-cell")).toBeNull();
    expect(parseCellIdRaw("A1")).toEqual({ row: 0, col: 0 });
  });
});

describe("engine — range + ref shift", () => {
  test("parseRange returns coords for A1:B3", () => {
    const p = parseRange("A1:B3");
    expect(p).not.toBeNull();
    expect(p!.start).toEqual({ row: 0, col: 0 });
    expect(p!.end_col).toBe(1);
    expect(p!.end_row).toBe(2);
  });

  test("shiftFormulaRefs translates relative refs", () => {
    expect(shiftFormulaRefs("=A1+B1", 0, 1, 100, 26)).toBe("=B1+C1");
    expect(shiftFormulaRefs("=A1+B1", 1, 0, 100, 26)).toBe("=A2+B2");
  });

  test("absolute refs ($A$1) stay put", () => {
    expect(shiftFormulaRefs("=$A$1+B1", 0, 1, 100, 26)).toBe("=$A$1+C1");
  });
});

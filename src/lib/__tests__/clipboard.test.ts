import { describe, expect, test } from "vitest";
import {
  buildCopyPayload,
  parseClipboardData,
  type CopyCell,
} from "../clipboard";

function dt(html: string, text: string): DataTransfer {
  const d = new DataTransfer();
  if (html) d.setData("text/html", html);
  if (text) d.setData("text/plain", text);
  return d;
}

describe("buildCopyPayload — text", () => {
  test("TSV rows joined with newlines", () => {
    const grid: CopyCell[][] = [
      [{ value: "a" }, { value: "b" }],
      [{ value: "c" }, { value: "d" }],
    ];
    const { text } = buildCopyPayload(grid, "A1");
    expect(text).toBe("a\tb\nc\td");
  });
});

describe("buildCopyPayload — html", () => {
  test("includes data-sheets-source-anchor", () => {
    const { html } = buildCopyPayload([[{ value: "x" }]], "B3");
    expect(html).toContain('data-sheets-source-anchor="B3"');
  });

  test("formula cell carries data-sheets-formula", () => {
    const { html } = buildCopyPayload(
      [[{ value: "5", formula: "=2+3" }]],
      "A1",
    );
    expect(html).toContain('data-sheets-formula="=2+3"');
    // Visible td text stays the computed value, not the formula.
    expect(html).toContain(">5</td>");
  });

  test("escapes HTML special chars in values", () => {
    const { html } = buildCopyPayload([[{ value: "<&>" }]], "A1");
    expect(html).toContain(">&lt;&amp;&gt;</td>");
  });

  test("bold + italic + textColor + fillColor + hAlign all serialize", () => {
    const { html } = buildCopyPayload(
      [
        [
          {
            value: "x",
            bold: true,
            italic: true,
            textColor: "#ff0000",
            fillColor: "#ffff00",
            hAlign: "center",
          },
        ],
      ],
      "A1",
    );
    expect(html).toContain("font-weight:bold");
    expect(html).toContain("font-style:italic");
    expect(html).toContain("color:#ff0000");
    expect(html).toContain("background-color:#ffff00");
    expect(html).toContain("text-align:center");
  });
});

describe("parseClipboardData — round trip with self", () => {
  test("emit + parse preserves grid + anchor + formula", () => {
    const { html, text } = buildCopyPayload(
      [
        [{ value: "1" }, { value: "2" }],
        [{ value: "3", formula: "=A1+A2" }, { value: "4" }],
      ],
      "B2",
    );
    const parsed = parseClipboardData(dt(html, text));
    expect(parsed.sourceAnchor).toBe("B2");
    expect(parsed.grid).toHaveLength(2);
    expect(parsed.grid[0][0].value).toBe("1");
    expect(parsed.grid[1][0].formula).toBe("=A1+A2");
  });
});

describe("parseClipboardData — external sources", () => {
  test("plain TSV", () => {
    const parsed = parseClipboardData(dt("", "a\tb\nc\td"));
    expect(parsed.sourceAnchor).toBeUndefined();
    expect(parsed.grid).toEqual([
      [{ value: "a" }, { value: "b" }],
      [{ value: "c" }, { value: "d" }],
    ]);
  });

  test("markdown table needs a real separator row", () => {
    const md = "| a | b |\n|---|---|\n| 1 | 2 |";
    const parsed = parseClipboardData(dt("", md));
    expect(parsed.grid).toEqual([
      [{ value: "a" }, { value: "b" }],
      [{ value: "1" }, { value: "2" }],
    ]);
  });

  test("pipe in plain text without separator stays as one cell", () => {
    const parsed = parseClipboardData(dt("", "a|b"));
    expect(parsed.grid).toEqual([[{ value: "a|b" }]]);
  });

  test("blank middle line becomes a single-empty-cell row", () => {
    const parsed = parseClipboardData(dt("", "a\tb\n\nc\td"));
    expect(parsed.grid).toEqual([
      [{ value: "a" }, { value: "b" }],
      [{ value: "" }],
      [{ value: "c" }, { value: "d" }],
    ]);
  });

  test("th elements are read as bold", () => {
    const html = "<table><tr><th>x</th></tr></table>";
    const parsed = parseClipboardData(dt(html, ""));
    expect(parsed.grid[0][0].bold).toBe(true);
  });
});

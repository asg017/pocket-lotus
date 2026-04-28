import { beforeEach, describe, expect, test } from "vitest";
import { get } from "svelte/store";
import {
  init,
  createWorkbook,
  openWorkbook,
  deleteWorkbook,
  renameWorkbook,
  flushSave,
  markCellDirty,
  activeWorkbookId,
  workbookList,
} from "../persistence";
import { cells, cellsWritable } from "../spreadsheet";
import { idb } from "../../idb";

beforeEach(() => {
  // global setup already deleted the IDB database, but we also need
  // to forget the in-memory _activeWorkbook by re-init'ing.
});

async function freshInit() {
  await init();
}

describe("init / hydration", () => {
  test("first run creates a default workbook and activates it", async () => {
    await freshInit();
    const list = get(workbookList);
    expect(list).toHaveLength(1);
    expect(get(activeWorkbookId)).toBe(list[0].id);
  });

  test("re-init reopens lastOpenedWorkbookId", async () => {
    await freshInit();
    const idA = await createWorkbook("A");
    const idB = await createWorkbook("B");
    expect(get(activeWorkbookId)).toBe(idB);
    await openWorkbook(idA);
    // Simulate a reload — drop in-memory state, reinit
    await freshInit();
    expect(get(activeWorkbookId)).toBe(idA);
  });
});

describe("save + reload round-trip", () => {
  test("cell value + format survives flush + re-open", async () => {
    await freshInit();
    cells.setCellValue("A1", "hello");
    cells.setCellFormat("A1", { bold: true, fillColor: "#ffeecc" });
    markCellDirty("A1");
    await flushSave();

    const id = get(activeWorkbookId)!;
    // Force a fresh open from disk
    await openWorkbook(id);

    const reread = get(cellsWritable).get("A1");
    expect(reread?.rawValue).toBe("hello");
    expect(reread?.format.bold).toBe(true);
    expect(reread?.format.fillColor).toBe("#ffeecc");
  });

  test("formula cell recomputes on reload", async () => {
    await freshInit();
    cells.setCellValue("A1", "10");
    cells.setCellValue("A2", "=A1*2");
    markCellDirty("A1");
    markCellDirty("A2");
    await flushSave();

    const id = get(activeWorkbookId)!;
    await openWorkbook(id);

    expect(get(cellsWritable).get("A2")?.computedValue).toBe(20);
  });

  test("workbooks are isolated — A's edits don't leak into B", async () => {
    await freshInit();
    const idA = get(activeWorkbookId)!;
    cells.setCellValue("A1", "in-A");
    markCellDirty("A1");
    await flushSave();

    const idB = await createWorkbook("B");
    expect(get(cellsWritable).get("A1")?.rawValue ?? "").toBe("");
    cells.setCellValue("A1", "in-B");
    markCellDirty("A1");
    await flushSave();

    await openWorkbook(idA);
    expect(get(cellsWritable).get("A1")?.rawValue).toBe("in-A");
    await openWorkbook(idB);
    expect(get(cellsWritable).get("A1")?.rawValue).toBe("in-B");
  });
});

describe("workbook lifecycle", () => {
  test("rename updates the workbook list", async () => {
    await freshInit();
    const id = get(activeWorkbookId)!;
    await renameWorkbook(id, "renamed");
    expect(get(workbookList).find((w) => w.id === id)?.name).toBe("renamed");
  });

  test("delete removes from list and switches to a sibling", async () => {
    await freshInit();
    const idB = await createWorkbook("B");
    expect(get(activeWorkbookId)).toBe(idB);
    await deleteWorkbook(idB);
    expect(get(workbookList).find((w) => w.id === idB)).toBeUndefined();
    expect(get(activeWorkbookId)).not.toBe(idB);
  });

  test("delete-only-workbook seeds a fresh Untitled", async () => {
    await freshInit();
    const id = get(activeWorkbookId)!;
    await deleteWorkbook(id);
    const list = get(workbookList);
    expect(list).toHaveLength(1);
    expect(list[0].id).not.toBe(id);
  });
});

// silence unused-import warning if idb gets dropped from a future revision
void idb;

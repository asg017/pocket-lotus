// Per-spec baseline reset. Each test starts with an empty cells map,
// nothing selected, no clipboard mark, and a fresh IDB database (so
// persistence tests don't bleed into each other).
import { beforeEach } from "vitest";

beforeEach(async () => {
  const { cells, selectedCell, selectedCells, selectionAnchor, editingCell } =
    await import("./lib/stores/spreadsheet");
  cells.clear();
  selectedCell.set(null);
  selectionAnchor.set(null);
  selectedCells.set(new Set());
  editingCell.set(null);

  const { clearClipboardMark } = await import("./lib/stores/clipboard");
  clearClipboardMark();

  // Wipe the IDB database between tests so persistence specs see a
  // clean slate. Must close the cached connection first or
  // ``deleteDatabase`` blocks indefinitely waiting for it.
  const { closeDb } = await import("./lib/idb");
  await closeDb();
  await deleteDb("pocket-lotus");
});

function deleteDb(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

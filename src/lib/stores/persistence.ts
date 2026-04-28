/**
 * Multi-workbook IndexedDB persistence.
 *
 * Storage shape:
 *   workbooks store, key = workbook.id
 *     StoredWorkbook { id, name, color, cells, columnWidths, schemaVersion, updatedAt }
 *   meta store
 *     "lastOpenedWorkbookId" → string
 *
 * Save model: edits flip a dirty flag, debounced 300ms; flushSave()
 * forces an immediate write. The whole workbook is serialized in a
 * single put — fine for a 26x100 grid.
 */
import { writable, get } from "svelte/store";
import type { CellData, CellFormat, CellId } from "../spreadsheet/types";
import {
  cells,
  cellsWritable,
  clearUndoHistory,
  columnWidths,
  resetColumnWidths,
} from "./spreadsheet";
import { clearClipboardMark } from "./clipboard";
import { createDefaultFormat, hasNonDefaultFormat } from "../spreadsheet/formatter";
import { idb } from "../idb";

export interface StoredCell {
  rawValue: string;
  format?: CellFormat;
}

export interface StoredWorkbook {
  id: string;
  name: string;
  color: string;
  cells: Record<CellId, StoredCell>;
  columnWidths: Record<string, number>;
  schemaVersion: 1;
  updatedAt: number;
}

export interface WorkbookMeta {
  id: string;
  name: string;
  color: string;
  updatedAt: number;
}

const SCHEMA_VERSION = 1;
const META_KEY_LAST_OPENED = "lastOpenedWorkbookId";
const SAVE_DEBOUNCE_MS = 300;

const PALETTE = [
  "#276890", "#4a7c59", "#7b5ea7", "#c17d3a",
  "#a8395d", "#3a7d7b", "#8a6e2f", "#5e6f8a",
];

// ── Active workbook + dirty tracking ─────────────────────────────

export const activeWorkbookId = writable<string | null>(null);
export const workbookList = writable<WorkbookMeta[]>([]);

let _activeWorkbook: StoredWorkbook | null = null;
let _dirty = false;
let _saveTimer: number | null = null;

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function pickColor(existing: WorkbookMeta[]): string {
  return PALETTE[existing.length % PALETTE.length];
}

// ── Public API ───────────────────────────────────────────────────

export async function init(): Promise<void> {
  // Drop in-memory state so a re-init (tests, or a hypothetical
  // workbook-reset path in prod) starts clean — IDB is authoritative.
  if (_saveTimer !== null) {
    clearTimeout(_saveTimer);
    _saveTimer = null;
  }
  _activeWorkbook = null;
  _dirty = false;

  const all = await idb.listWorkbooks<StoredWorkbook>();
  if (all.length === 0) {
    const wb = newWorkbookRecord("Untitled");
    await idb.putWorkbook(wb);
    all.push(wb);
  }
  workbookList.set(toMetaList(all));
  const lastId = await idb.getMeta<string>(META_KEY_LAST_OPENED);
  const fromLast = lastId ? all.find((w) => w.id === lastId) : undefined;
  const target = fromLast ?? all[0];
  await openWorkbook(target.id);
}

export async function refreshWorkbookList(): Promise<void> {
  const all = await idb.listWorkbooks<StoredWorkbook>();
  workbookList.set(toMetaList(all));
}

function toMetaList(all: StoredWorkbook[]): WorkbookMeta[] {
  return all
    .map(({ id, name, color, updatedAt }) => ({ id, name, color, updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function createWorkbook(name = "Untitled"): Promise<string> {
  const list = await idb.listWorkbooks<StoredWorkbook>();
  const wb = newWorkbookRecord(name, pickColor(toMetaList(list)));
  await idb.putWorkbook(wb);
  await refreshWorkbookList();
  await openWorkbook(wb.id);
  return wb.id;
}

export async function deleteWorkbook(id: string): Promise<void> {
  // If we're deleting the active workbook, drop the in-memory ref +
  // dirty flag *before* the delete. Otherwise the subsequent
  // ``openWorkbook`` triggers a ``flushSave`` that would re-put the
  // just-deleted record.
  const wasActive = _activeWorkbook?.id === id;
  if (wasActive) {
    if (_saveTimer !== null) { clearTimeout(_saveTimer); _saveTimer = null; }
    _activeWorkbook = null;
    _dirty = false;
  }
  await idb.deleteWorkbook(id);
  const remaining = await idb.listWorkbooks<StoredWorkbook>();
  if (remaining.length === 0) {
    const wb = newWorkbookRecord("Untitled");
    await idb.putWorkbook(wb);
    remaining.push(wb);
  }
  workbookList.set(toMetaList(remaining));
  if (wasActive) {
    await openWorkbook(remaining[0].id);
  }
}

export async function renameWorkbook(id: string, name: string): Promise<void> {
  const wb = await idb.getWorkbook<StoredWorkbook>(id);
  if (!wb) return;
  wb.name = name;
  wb.updatedAt = Date.now();
  await idb.putWorkbook(wb);
  if (_activeWorkbook?.id === id) _activeWorkbook.name = name;
  await refreshWorkbookList();
}

export async function openWorkbook(id: string): Promise<void> {
  await flushSave(); // persist any pending edits on the current workbook
  const wb = await idb.getWorkbook<StoredWorkbook>(id);
  if (!wb) throw new Error(`workbook ${id} not found`);
  hydrate(wb);
  await idb.setMeta(META_KEY_LAST_OPENED, id);
}

/** Flag a cell as dirty and schedule a debounced save. */
export function markCellDirty(_id: CellId): void {
  _dirty = true;
  if (_saveTimer !== null) return;
  _saveTimer = window.setTimeout(() => {
    _saveTimer = null;
    void flushSave();
  }, SAVE_DEBOUNCE_MS);
}

/** Force a synchronous-as-possible save. Returns the in-flight promise. */
export async function flushSave(): Promise<void> {
  if (!_activeWorkbook) return;
  if (_saveTimer !== null) {
    clearTimeout(_saveTimer);
    _saveTimer = null;
  }
  if (!_dirty) return;
  _dirty = false;
  serializeFromStores(_activeWorkbook);
  _activeWorkbook.updatedAt = Date.now();
  await idb.putWorkbook(_activeWorkbook);
  await refreshWorkbookList();
}

/** Persist a non-cell change (e.g. column width). */
export function markWorkbookDirty(): void {
  _dirty = true;
  if (_saveTimer !== null) return;
  _saveTimer = window.setTimeout(() => {
    _saveTimer = null;
    void flushSave();
  }, SAVE_DEBOUNCE_MS);
}

// ── Internals ────────────────────────────────────────────────────

function newWorkbookRecord(name: string, color = PALETTE[0]): StoredWorkbook {
  return {
    id: uid(),
    name,
    color,
    cells: {},
    columnWidths: {},
    schemaVersion: SCHEMA_VERSION,
    updatedAt: Date.now(),
  };
}

function hydrate(wb: StoredWorkbook): void {
  _activeWorkbook = wb;
  clearClipboardMark();
  clearUndoHistory();

  // Build CellData map and load into engine via replaceAndRecalculate.
  const map = new Map<CellId, CellData>();
  for (const [id, stored] of Object.entries(wb.cells)) {
    const raw = stored.rawValue ?? "";
    map.set(id as CellId, {
      rawValue: raw,
      computedValue: null,
      formula: raw.startsWith("=") ? raw : null,
      format: { ...createDefaultFormat(), ...(stored.format ?? {}) },
      error: null,
    });
  }
  cells.replaceAndRecalculate(map);
  resetColumnWidths(wb.columnWidths ?? {});
  activeWorkbookId.set(wb.id);
}

function serializeFromStores(wb: StoredWorkbook): void {
  const map = get(cellsWritable);
  const out: Record<string, StoredCell> = {};
  for (const [id, cell] of map) {
    if (!cell.rawValue && !hasNonDefaultFormat(cell.format)) continue;
    const stored: StoredCell = { rawValue: cell.rawValue };
    if (hasNonDefaultFormat(cell.format)) stored.format = cell.format;
    out[id] = stored;
  }
  wb.cells = out;
  wb.columnWidths = { ...get(columnWidths) };
}

// Auto-save on column-width changes too.
columnWidths.subscribe(() => {
  if (_activeWorkbook) markWorkbookDirty();
});

// Best-effort save on tab close.
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    if (!_activeWorkbook || !_dirty) return;
    serializeFromStores(_activeWorkbook);
    _activeWorkbook.updatedAt = Date.now();
    // ``putWorkbook`` is async; fire-and-forget. Modern browsers
    // generally allow IDB writes during pagehide if started synchronously.
    void idb.putWorkbook(_activeWorkbook);
  });
}

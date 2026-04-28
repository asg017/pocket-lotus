/**
 * Slimmed cell-nav keymap. Lifted from datasette-sheets, dropping
 * dropdown / checkbox bindings (we don't have those control types).
 */
import type { CellId } from "./types";

export type ModFlag = "meta" | "shift" | "alt";

export interface KeyMatch {
  key: string;
  mods?: ModFlag[];
  not?: ModFlag[];
}

export type ExecResult = "handled" | "passthrough";

export interface KeyBinding<Ctx> {
  id: string;
  match: KeyMatch;
  exec: (ctx: Ctx) => ExecResult;
}

export function matches(e: KeyboardEvent, m: KeyMatch): boolean {
  if (e.key.toLowerCase() !== m.key.toLowerCase()) return false;
  const meta = e.metaKey || e.ctrlKey;
  for (const mod of m.mods ?? []) {
    if (mod === "meta" && !meta) return false;
    if (mod === "shift" && !e.shiftKey) return false;
    if (mod === "alt" && !e.altKey) return false;
  }
  for (const mod of m.not ?? []) {
    if (mod === "meta" && meta) return false;
    if (mod === "shift" && e.shiftKey) return false;
    if (mod === "alt" && e.altKey) return false;
  }
  return true;
}

export function dispatchKeydown<Ctx>(
  e: KeyboardEvent,
  ctx: Ctx,
  bindings: ReadonlyArray<KeyBinding<Ctx>>,
): boolean {
  for (const b of bindings) {
    if (!matches(e, b.match)) continue;
    if (b.exec(ctx) === "handled") return true;
  }
  return false;
}

export interface CellKeydownContext {
  event: KeyboardEvent;
  cellId: CellId;
  selectionFarEdge: CellId | null;
  startEditing: (initialValue?: string) => void;
  focusCell: (id: CellId) => void;
  navigate: (
    from: CellId,
    dir: "up" | "down" | "left" | "right",
    jumpEdge: boolean,
  ) => CellId;
  selectSingle: (id: CellId) => void;
  selectRange: (id: CellId, opts?: { keepActive?: boolean }) => void;
  toggleFormatFlag: (
    flag: "bold" | "italic" | "underline" | "strikethrough",
  ) => void;
  clearAllFormat: () => void;
  clearCells: () => void;
  flushSave: () => void;
  pushUndo: () => void;
  undo: () => void;
  redo: () => void;
}

const ARROW_DIR: Record<string, "up" | "down" | "left" | "right" | undefined> = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
};

export const cellNavBindings: ReadonlyArray<KeyBinding<CellKeydownContext>> = [
  {
    id: "sheet.editing.f2-or-enter",
    match: { key: "Enter" },
    exec: (ctx) => {
      ctx.event.preventDefault();
      ctx.startEditing();
      return "handled";
    },
  },
  {
    id: "sheet.editing.f2-or-enter",
    match: { key: "F2" },
    exec: (ctx) => {
      ctx.event.preventDefault();
      ctx.startEditing();
      return "handled";
    },
  },
  {
    id: "sheet.undo.cmd-z",
    match: { key: "z", mods: ["meta"], not: ["shift"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.undo(); return "handled"; },
  },
  {
    id: "sheet.undo.redo",
    match: { key: "z", mods: ["meta", "shift"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.redo(); return "handled"; },
  },
  {
    id: "sheet.undo.redo",
    match: { key: "y", mods: ["meta"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.redo(); return "handled"; },
  },
  {
    id: "sheet.format.bold-toggle",
    match: { key: "b", mods: ["meta"], not: ["shift"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.toggleFormatFlag("bold"); return "handled"; },
  },
  {
    id: "sheet.format.italic-toggle",
    match: { key: "i", mods: ["meta"], not: ["shift"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.toggleFormatFlag("italic"); return "handled"; },
  },
  {
    id: "sheet.format.underline-toggle",
    match: { key: "u", mods: ["meta"], not: ["shift"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.toggleFormatFlag("underline"); return "handled"; },
  },
  {
    id: "sheet.format.strikethrough-toggle",
    match: { key: "x", mods: ["meta", "shift"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.toggleFormatFlag("strikethrough"); return "handled"; },
  },
  {
    id: "sheet.format.clear",
    match: { key: "\\", mods: ["meta"] },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.event.stopPropagation(); ctx.clearAllFormat(); return "handled"; },
  },
  {
    id: "sheet.delete.delete-key-clears",
    match: { key: "Backspace" },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.clearCells(); return "handled"; },
  },
  {
    id: "sheet.delete.delete-key-clears",
    match: { key: "Delete" },
    exec: (ctx) => { ctx.event.preventDefault(); ctx.clearCells(); return "handled"; },
  },
  {
    id: "sheet.navigation.tab-nav-move",
    match: { key: "Tab", not: ["shift"] },
    exec: (ctx) => {
      ctx.event.preventDefault();
      const t = ctx.navigate(ctx.cellId, "right", false);
      ctx.selectSingle(t); ctx.focusCell(t);
      return "handled";
    },
  },
  {
    id: "sheet.navigation.tab-nav-move",
    match: { key: "Tab", mods: ["shift"] },
    exec: (ctx) => {
      ctx.event.preventDefault();
      const t = ctx.navigate(ctx.cellId, "left", false);
      ctx.selectSingle(t); ctx.focusCell(t);
      return "handled";
    },
  },
  ...(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] as const).map((key) =>
    ({
      id: "sheet.navigation.shift-arrow-extend",
      match: { key },
      exec: (ctx: CellKeydownContext) => {
        ctx.event.preventDefault();
        const dir = ARROW_DIR[ctx.event.key]!;
        const meta = ctx.event.metaKey || ctx.event.ctrlKey;
        const shift = ctx.event.shiftKey;
        if (shift) {
          const from = ctx.selectionFarEdge ?? ctx.cellId;
          const t = ctx.navigate(from, dir, meta);
          ctx.selectRange(t, { keepActive: true });
        } else {
          const t = ctx.navigate(ctx.cellId, dir, meta);
          ctx.selectSingle(t); ctx.focusCell(t);
        }
        return "handled";
      },
    }) satisfies KeyBinding<CellKeydownContext>,
  ),
];

export function isPrintableEditTrigger(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  if (e.key.length !== 1) return false;
  return /^[a-zA-Z0-9=]$/.test(e.key);
}

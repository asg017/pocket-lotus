/**
 * Formula-edit subsystem — autocomplete + signature help + pointing
 * mode. Lifted from datasette-sheets with namedRanges removed (we have
 * none in pocket-lotus v1).
 */
import { get, writable, type Writable } from "svelte/store";
import {
  extractFormulaRefs,
  findStringLiterals,
  getCallAtCursor,
  isCursorInString,
  listFunctionNames,
  lookupFunction,
  STRING_COLOR,
  type FnInfo,
} from "./formula-helpers";
import { formulaInOpenCall } from "../stores/spreadsheet";

export interface Segment { text: string; color: string | null }

export function buildFormulaSegments(formula: string): Segment[] {
  const refs = extractFormulaRefs(formula);
  const strings = findStringLiterals(formula);
  const spans: { start: number; end: number; color: string }[] = [
    ...refs.map((r) => ({ start: r.start, end: r.end, color: r.color })),
    ...strings.map((s) => ({ ...s, color: STRING_COLOR })),
  ];
  if (spans.length === 0) return [{ text: formula, color: null }];
  spans.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let pos = 0;
  for (const span of spans) {
    if (span.start > pos) out.push({ text: formula.slice(pos, span.start), color: null });
    out.push({ text: formula.slice(span.start, span.end), color: span.color });
    pos = span.end;
  }
  if (pos < formula.length) out.push({ text: formula.slice(pos), color: null });
  return out;
}

export function getPartialAtCursor(text: string, cursor: number): { start: number; prefix: string } | null {
  let i = cursor;
  while (i > 0 && /[A-Za-z0-9_]/.test(text[i - 1])) i--;
  if (i >= cursor) return null;
  if (!/[A-Za-z_]/.test(text[i])) return null;
  if (i > 0 && text[i - 1] === ":") return null;
  const prefix = text.slice(i, cursor);
  if (/^[A-Za-z]+\d+$/.test(prefix)) return null;
  return { start: i, prefix };
}

export function computeAutocompleteMatches(prefix: string, fnNames: readonly string[]): string[] {
  const upper = prefix.toUpperCase();
  const out: string[] = [];
  for (const n of fnNames) {
    if (n.startsWith(upper) && n !== upper) out.push(n);
  }
  return out;
}

export interface FormulaPointingRef { start: number; end: number; cellId: string }

export type FormulaPopupMode =
  | { kind: "idle" }
  | { kind: "autocomplete"; matches: string[]; index: number; replace: { start: number; end: number } }
  | { kind: "signature-help"; info: FnInfo; argIndex: number };

const IDLE: FormulaPopupMode = { kind: "idle" };

export interface FormulaEditState {
  mode: Writable<FormulaPopupMode>;
  pointingRef: Writable<FormulaPointingRef | null>;
  updateAutocomplete(input: HTMLInputElement): void;
  closeAutocomplete(): void;
  updateSignatureHelp(input: HTMLInputElement): void;
  closeSignatureHelp(): void;
  setPointing(ref: FormulaPointingRef | null): void;
  clearPointing(): void;
  reset(): void;
}

export function createFormulaEditState(): FormulaEditState {
  const mode = writable<FormulaPopupMode>(IDLE);
  const pointingRef = writable<FormulaPointingRef | null>(null);

  const isAutocompleteOpen = () => get(mode).kind === "autocomplete";

  function closeAutocomplete() {
    if (isAutocompleteOpen()) mode.set(IDLE);
  }
  function closeSignatureHelp() {
    const m = get(mode);
    if (m.kind === "signature-help") mode.set(IDLE);
    formulaInOpenCall.set(false);
  }
  function updateAutocomplete(input: HTMLInputElement) {
    const val = input.value;
    if (!val.startsWith("=")) return closeAutocomplete();
    const cursor = input.selectionStart ?? val.length;
    if (isCursorInString(val, cursor)) return closeAutocomplete();
    const partial = getPartialAtCursor(val, cursor);
    if (!partial) return closeAutocomplete();
    const matches = computeAutocompleteMatches(partial.prefix, listFunctionNames());
    if (matches.length === 0) return closeAutocomplete();
    const prev = get(mode);
    const prevIndex = prev.kind === "autocomplete" ? prev.index : 0;
    const index = prevIndex >= matches.length ? 0 : prevIndex;
    mode.set({ kind: "autocomplete", matches, index, replace: { start: partial.start, end: cursor } });
  }
  function updateSignatureHelp(input: HTMLInputElement) {
    if (isAutocompleteOpen()) { formulaInOpenCall.set(false); return; }
    const val = input.value;
    if (!val.startsWith("=")) { closeSignatureHelp(); return; }
    const cursor = input.selectionStart ?? val.length;
    const call = getCallAtCursor(val, cursor);
    if (!call) { closeSignatureHelp(); return; }
    formulaInOpenCall.set(true);
    const info = lookupFunction(call.name);
    if (!info) {
      const m = get(mode);
      if (m.kind === "signature-help") mode.set(IDLE);
      return;
    }
    mode.set({ kind: "signature-help", info, argIndex: call.argIndex });
  }
  function setPointing(ref: FormulaPointingRef | null) { pointingRef.set(ref); }
  function clearPointing() { if (get(pointingRef) !== null) pointingRef.set(null); }
  function reset() { mode.set(IDLE); pointingRef.set(null); formulaInOpenCall.set(false); }

  return {
    mode, pointingRef,
    updateAutocomplete, closeAutocomplete,
    updateSignatureHelp, closeSignatureHelp,
    setPointing, clearPointing, reset,
  };
}

export interface FormulaArrowContext {
  cellId: string;
  editValue: string;
  input: HTMLInputElement | null;
  canInsertCellRef: (text: string, cursor: number) => boolean;
  navigate: (from: string, dir: "up" | "down" | "left" | "right") => string;
  setEditValue: (next: string) => void;
}

export type ArrowHandlerResult =
  | { kind: "handled"; caret: number; refreshSignatureHelp: boolean }
  | { kind: "passthrough" };

const ARROW_DIR: Record<string, "up" | "down" | "left" | "right" | undefined> = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
};

export function handleFormulaArrowKey(
  state: FormulaEditState,
  e: KeyboardEvent,
  ctx: FormulaArrowContext,
): ArrowHandlerResult {
  const dir = ARROW_DIR[e.key];
  if (!dir) return { kind: "passthrough" };
  if (!ctx.editValue.startsWith("=")) return { kind: "passthrough" };
  const cursorPos = ctx.input?.selectionStart ?? ctx.editValue.length;
  const pointing = get(state.pointingRef);
  const allowRef = ctx.canInsertCellRef(ctx.editValue, cursorPos) || pointing;
  if (!allowRef) return { kind: "passthrough" };
  e.preventDefault();
  e.stopPropagation();
  const fromCell = pointing ? pointing.cellId : ctx.cellId;
  const targetId = ctx.navigate(fromCell, dir);
  let newValue: string;
  let refStart: number;
  if (pointing) {
    newValue = ctx.editValue.slice(0, pointing.start) + targetId + ctx.editValue.slice(pointing.end);
    refStart = pointing.start;
  } else {
    newValue = ctx.editValue.slice(0, cursorPos) + targetId + ctx.editValue.slice(cursorPos);
    refStart = cursorPos;
  }
  const refEnd = refStart + targetId.length;
  state.setPointing({ start: refStart, end: refEnd, cellId: targetId });
  ctx.setEditValue(newValue);
  return { kind: "handled", caret: refEnd, refreshSignatureHelp: true };
}

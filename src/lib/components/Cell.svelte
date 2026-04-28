<script lang="ts">
  import { tick } from "svelte";
  import { get } from "svelte/store";
  import {
    cells,
    cellsWritable,
    selectedCell,
    selectedCells,
    editingCell,
    editValue,
    selectionAnchor,
    selectionFarEdge,
    formulaRefColors,
    formulaInOpenCall,
    isDragging,
    selectSingle,
    selectToggle,
    selectRange,
    navigate,
    pushUndo,
    undo,
    redo,
    parseCellId,
    COLUMNS,
    ROWS,
  } from "../stores/spreadsheet";
  import { clipboardRange, clipboardBounds } from "../stores/clipboard";
  import { formatValue } from "../spreadsheet/formatter";
  import {
    canInsertCellRef,
    extractFormulaRefs,
    expandRefCells,
    isFunctionName,
  } from "../spreadsheet/formula-helpers";
  import {
    buildFormulaSegments,
    createFormulaEditState,
    handleFormulaArrowKey,
  } from "../spreadsheet/formula-edit";
  import {
    cellNavBindings,
    dispatchKeydown,
    isPrintableEditTrigger,
    type CellKeydownContext,
  } from "../spreadsheet/keymap";
  import {
    toggleFormatFlag,
    clearAllFormat,
    clearSelectedCells,
  } from "../formatCommands";
  import { markCellDirty, flushSave } from "../stores/persistence";
  import SignatureHelpPopup from "./SignatureHelpPopup.svelte";
  import { anchorTo } from "../actions/anchorTo";
  import type { CellId } from "../spreadsheet/types";

  let { cellId }: { cellId: CellId } = $props();

  let inputRef = $state<HTMLInputElement | null>(null);

  let cell = $derived($cellsWritable.get(cellId));
  let parsed = $derived(parseCellId(cellId));

  let isSelected = $derived($selectedCell === cellId);
  let isHighlighted = $derived($selectedCells.has(cellId));
  let isEditing = $derived($editingCell === cellId);
  let isClipboardMarked = $derived($clipboardRange.has(cellId));
  let refColor = $derived($formulaRefColors.get(cellId) ?? null);

  let clipboardEdgeTop = $derived(
    isClipboardMarked && $clipboardBounds !== null && parsed.row === $clipboardBounds.minRow,
  );
  let clipboardEdgeBottom = $derived(
    isClipboardMarked && $clipboardBounds !== null && parsed.row === $clipboardBounds.maxRow,
  );
  let clipboardEdgeLeft = $derived(
    isClipboardMarked && $clipboardBounds !== null && parsed.colIndex === $clipboardBounds.minCol,
  );
  let clipboardEdgeRight = $derived(
    isClipboardMarked && $clipboardBounds !== null && parsed.colIndex === $clipboardBounds.maxCol,
  );

  let displayValue = $derived.by(() => {
    if (!cell) return "";
    if (cell.error) return cell.error;
    return formatValue(cell.computedValue, cell.format);
  });

  let isNumeric = $derived(cell != null && typeof cell.computedValue === "number");
  let isBoolean = $derived(cell != null && typeof cell.computedValue === "boolean");
  let isBold = $derived(cell?.format.bold === true);
  let isItalic = $derived(cell?.format.italic === true);
  let isUnderline = $derived(cell?.format.underline === true);
  let isStrikethrough = $derived(cell?.format.strikethrough === true);
  let hAlign = $derived(cell?.format.hAlign ?? null);
  let textColor = $derived(cell?.format.textColor ?? null);
  let fillColor = $derived(cell?.format.fillColor ?? null);

  let cellInlineStyle = $derived.by(() => {
    const parts: string[] = [];
    if (refColor && !isEditing) parts.push(`--ref-color:${refColor};`);
    if (fillColor) parts.push(`--cell-fill:${fillColor};`);
    return parts.join("");
  });

  $effect(() => {
    if (isEditing && $editValue.startsWith("=")) updateFormulaRefColors($editValue);
    else if (isEditing) formulaRefColors.set(new Map());
  });

  function updateFormulaRefColors(formula: string) {
    const refs = extractFormulaRefs(formula);
    const maxCol = COLUMNS.length - 1;
    const maxRow = ROWS[ROWS.length - 1];
    const colorMap = new Map<CellId, string>();
    const emptyNames = new Map<string, string>();
    for (const ref of refs) {
      for (const id of expandRefCells(ref, emptyNames, maxCol, maxRow)) {
        colorMap.set(id as CellId, ref.color);
      }
    }
    formulaRefColors.set(colorMap);
  }

  const formulaEdit = createFormulaEditState();
  const formulaMode = formulaEdit.mode;

  let formulaSegments = $derived(
    isEditing && $editValue.startsWith("=") ? buildFormulaSegments($editValue) : [],
  );
  let autocompleteMatches = $derived(
    $formulaMode.kind === "autocomplete" ? $formulaMode.matches : [],
  );
  let autocompleteIndex = $derived(
    $formulaMode.kind === "autocomplete" ? $formulaMode.index : 0,
  );
  let functionHelp = $derived(
    $formulaMode.kind === "signature-help"
      ? { info: $formulaMode.info, argIndex: $formulaMode.argIndex }
      : null,
  );

  let mousedownHandled = $state(false);

  function getAutocompleteAnchor(): HTMLInputElement | null {
    return inputRef;
  }

  function applyAutocomplete(name: string) {
    const m = get(formulaMode);
    if (!inputRef || m.kind !== "autocomplete") return;
    const val = $editValue;
    const { start, end } = m.replace;
    const asFunction = isFunctionName(name);
    const insert = asFunction ? `${name}(` : name;
    const newValue = val.slice(0, start) + insert + val.slice(end);
    editValue.set(newValue);
    formulaEdit.closeAutocomplete();
    tick().then(() => {
      if (inputRef) {
        const pos = start + insert.length;
        inputRef.setSelectionRange(pos, pos);
        inputRef.focus();
        formulaEdit.updateSignatureHelp(inputRef);
      }
    });
  }

  let measureRef = $state<HTMLSpanElement | null>(null);
  let editContentWidth = $state(0);

  $effect(() => {
    void $editValue;
    if (!isEditing || !measureRef) return;
    const w = measureRef.offsetWidth + 3;
    if (w !== editContentWidth) editContentWidth = w;
  });

  function handleInput(e: Event) {
    const t = e.target as HTMLInputElement;
    editValue.set(t.value);
    formulaEdit.clearPointing();
    formulaEdit.updateAutocomplete(t);
    formulaEdit.updateSignatureHelp(t);
  }

  function handleInputKeyup(e: KeyboardEvent) {
    formulaEdit.updateSignatureHelp(e.currentTarget as HTMLInputElement);
  }

  function handleInputClick(e: MouseEvent) {
    formulaEdit.updateSignatureHelp(e.currentTarget as HTMLInputElement);
  }

  function handleMousedown(e: MouseEvent) {
    if (isEditing) return;
    if (e.button === 2) return;
    mousedownHandled = true;
    if (e.shiftKey) selectRange(cellId);
    else if (e.metaKey || e.ctrlKey) selectToggle(cellId);
    else { selectSingle(cellId); isDragging.set(true); }
  }

  function handleClick(e: MouseEvent) {
    if (isEditing) return;
    if (mousedownHandled) { mousedownHandled = false; return; }
    if (e.shiftKey) selectRange(cellId);
    else if (e.metaKey || e.ctrlKey) selectToggle(cellId);
    else selectSingle(cellId);
  }

  function handleMouseenter() {
    if ($isDragging) selectRange(cellId, { keepActive: true });
  }

  function handleDoubleClick() {
    if ($selectedCell !== cellId || $selectedCells.size !== 1) selectSingle(cellId);
    editingCell.set(cellId);
    editValue.set(cell?.rawValue ?? "");
  }

  function handleBlur() {
    if ($editingCell === cellId) {
      pushUndo();
      markCellDirty(cellId);
      cells.setCellValue(cellId, $editValue);
      void flushSave();
      editingCell.set(null);
      formulaRefColors.set(new Map());
      formulaEdit.reset();
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    const popup = $formulaMode;
    if (popup.kind === "autocomplete") {
      if (e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation();
        formulaMode.set({ ...popup, index: (popup.index + 1) % popup.matches.length }); return;
      }
      if (e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation();
        formulaMode.set({ ...popup, index: (popup.index - 1 + popup.matches.length) % popup.matches.length }); return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault(); e.stopPropagation();
        applyAutocomplete(popup.matches[popup.index]); return;
      }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); formulaEdit.closeAutocomplete(); return; }
    }

    if (e.key.startsWith("Arrow")) {
      const arrowResult = handleFormulaArrowKey(formulaEdit, e, {
        cellId, editValue: $editValue, input: inputRef,
        canInsertCellRef,
        navigate: (from, dir) => navigate(from as CellId, dir),
        setEditValue: (v) => editValue.set(v),
      });
      if (arrowResult.kind === "handled") {
        const { caret, refreshSignatureHelp } = arrowResult;
        tick().then(() => {
          if (inputRef) {
            inputRef.setSelectionRange(caret, caret);
            if (refreshSignatureHelp) formulaEdit.updateSignatureHelp(inputRef);
          }
        });
        return;
      }
      e.stopPropagation();
      formulaEdit.clearPointing();
      return;
    }

    formulaEdit.clearPointing();

    if (e.key === "Enter") {
      e.stopPropagation();
      pushUndo();
      markCellDirty(cellId);
      cells.setCellValue(cellId, $editValue);
      void flushSave();
      editingCell.set(null);
      formulaRefColors.set(new Map());
      formulaEdit.closeSignatureHelp();
      const t = navigate(cellId, "down", false);
      if (t !== cellId) { selectSingle(t); focusCell(t); }
    } else if (e.key === "Escape") {
      e.stopPropagation();
      editingCell.set(null);
      formulaRefColors.set(new Map());
      formulaEdit.closeSignatureHelp();
      focusCell(cellId);
    } else if (e.key === "Tab") {
      e.preventDefault();
      markCellDirty(cellId);
      cells.setCellValue(cellId, $editValue);
      void flushSave();
      editingCell.set(null);
      formulaRefColors.set(new Map());
      formulaEdit.closeSignatureHelp();
      const t = navigate(cellId, "right", false);
      if (t !== cellId) { selectSingle(t); focusCell(t); }
    }
  }

  function focusCell(id: CellId) {
    tick().then(() => {
      const el = document.querySelector(`[data-cell-id="${id}"]`) as HTMLElement | null;
      el?.focus();
    });
  }

  function startEditing(initial: string = cell?.rawValue ?? "") {
    if ($selectedCell !== cellId || $selectedCells.size !== 1) selectSingle(cellId);
    editingCell.set(cellId);
    editValue.set(initial);
  }

  function focusOnMount(node: HTMLInputElement) {
    node.focus();
    const len = node.value.length;
    node.setSelectionRange(len, len);
  }

  function handleCellKeydown(e: KeyboardEvent) {
    if (isEditing) return;
    const ctx: CellKeydownContext = {
      event: e, cellId,
      selectionFarEdge: $selectionFarEdge,
      startEditing, focusCell,
      navigate, selectSingle, selectRange,
      toggleFormatFlag, clearAllFormat,
      clearCells: clearSelectedCells,
      flushSave: () => { void flushSave(); },
      pushUndo, undo, redo,
    };
    if (dispatchKeydown(e, ctx, cellNavBindings)) return;
    if (isPrintableEditTrigger(e)) {
      e.preventDefault();
      startEditing(e.key);
    }
  }

  function handleWindowMouseup() {
    if ($isDragging) isDragging.set(false);
  }
  $effect(() => {
    window.addEventListener("mouseup", handleWindowMouseup);
    return () => window.removeEventListener("mouseup", handleWindowMouseup);
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="cell"
  class:selected={isSelected}
  class:highlighted={isHighlighted && !isSelected}
  class:editing={isEditing}
  class:clipboard-marked={isClipboardMarked}
  class:clipboard-edge-top={clipboardEdgeTop}
  class:clipboard-edge-bottom={clipboardEdgeBottom}
  class:clipboard-edge-left={clipboardEdgeLeft}
  class:clipboard-edge-right={clipboardEdgeRight}
  class:error={cell?.error}
  class:ref-highlighted={refColor !== null && !isEditing}
  class:in-open-call={refColor !== null && !isEditing && $formulaInOpenCall}
  style={cellInlineStyle}
  onmousedown={handleMousedown}
  onmouseenter={handleMouseenter}
  onclick={handleClick}
  ondblclick={handleDoubleClick}
  onkeydown={handleCellKeydown}
  data-cell-id={cellId}
  role="gridcell"
  tabindex="0"
>
  {#if isEditing}
    <div
      class="formula-edit-wrapper"
      style="--edit-content-width: {editContentWidth}px"
    >
      <span class="edit-measure" aria-hidden="true" bind:this={measureRef}
        >{$editValue || " "}</span
      >
      {#if formulaSegments.length > 0}
        <div class="formula-overlay" aria-hidden="true">
          {#each formulaSegments as seg, i (i)}
            {#if seg.color}
              <span style="color:{seg.color};font-weight:600">{seg.text}</span>
            {:else}
              <span>{seg.text}</span>
            {/if}
          {/each}
        </div>
      {/if}
      <input
        bind:this={inputRef}
        use:focusOnMount
        type="text"
        class="cell-input"
        class:has-overlay={formulaSegments.length > 0}
        value={$editValue}
        onblur={handleBlur}
        onkeydown={handleKeydown}
        oninput={handleInput}
        onkeyup={handleInputKeyup}
        onclick={handleInputClick}
      />
    </div>
    {#if functionHelp}
      <SignatureHelpPopup
        info={functionHelp.info}
        argIndex={functionHelp.argIndex}
        getAnchor={getAutocompleteAnchor}
      />
    {/if}
    {#if autocompleteMatches.length > 0 && inputRef}
      <div
        class="autocomplete-popup"
        use:anchorTo={{ getAnchor: getAutocompleteAnchor, placement: "below" }}
        role="listbox"
      >
        {#each autocompleteMatches as match, i (match)}
          <button
            type="button"
            class="autocomplete-item"
            class:active={i === autocompleteIndex}
            onmousedown={(e) => { e.preventDefault(); applyAutocomplete(match); }}
          >
            {match}
          </button>
        {/each}
      </div>
    {/if}
  {:else}
    <span
      class="cell-value"
      class:numeric={isNumeric}
      class:boolean={isBoolean}
      class:bold={isBold}
      class:italic={isItalic}
      class:underline={isUnderline}
      class:strikethrough={isStrikethrough}
      class:h-left={hAlign === "left"}
      class:h-center={hAlign === "center"}
      class:h-right={hAlign === "right"}
      style={textColor ? `color:${textColor}` : ""}
      >{displayValue}</span
    >
  {/if}
</div>

<style>
  .cell {
    width: 100%;
    min-height: var(--sheet-row-height);
    border-right: 1px solid var(--sheet-border);
    border-bottom: 1px solid var(--sheet-border);
    padding: 0 var(--sheet-cell-padding-x);
    display: flex;
    align-items: center;
    background: var(--cell-fill, var(--sheet-surface));
    cursor: cell;
    overflow: hidden;
    box-sizing: border-box;
    user-select: none;
    position: relative;
    font-size: var(--sheet-font-size);
  }
  .cell:hover { background: var(--cell-fill, var(--sheet-hover-bg)); }
  .cell.selected { z-index: 1; background: var(--cell-fill, var(--sheet-selected-bg)); }
  .cell.selected::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 2px solid var(--sheet-accent);
    pointer-events: none;
    box-sizing: border-box;
    z-index: 10;
  }
  .cell.selected.editing::after { display: none; }
  .cell:focus, .cell:focus-visible { outline: none; }
  .cell.highlighted { background: var(--cell-fill, var(--sheet-highlight-bg)); }
  .cell.ref-highlighted {
    outline: 2px solid var(--ref-color);
    outline-offset: -1px;
    z-index: 1;
  }
  .cell.ref-highlighted.in-open-call {
    background: var(--cell-fill, color-mix(in srgb, var(--ref-color) 8%, #fff));
  }
  .cell.editing { padding: 0; user-select: text; overflow: visible; z-index: 10; }
  .cell.error { color: var(--sheet-error); }
  .cell.clipboard-edge-top { border-top: 1.5px dashed var(--sheet-accent); }
  .cell.clipboard-edge-bottom { border-bottom: 1.5px dashed var(--sheet-accent); }
  .cell.clipboard-edge-left { border-left: 1.5px dashed var(--sheet-accent); }
  .cell.clipboard-edge-right { border-right: 1.5px dashed var(--sheet-accent); }

  .formula-edit-wrapper {
    position: relative;
    width: min(80vw, var(--edit-content-width, 100%));
    min-width: 100%;
    flex-shrink: 0;
    align-self: stretch;
    background: var(--sheet-surface);
    outline: 2px solid var(--sheet-accent);
    outline-offset: -2px;
  }
  .edit-measure {
    position: absolute;
    top: 0; left: 0;
    visibility: hidden;
    white-space: pre;
    font-family: var(--sheet-font);
    font-size: var(--sheet-font-size);
    padding: 0 var(--sheet-cell-padding-x);
    pointer-events: none;
  }
  .formula-overlay {
    position: absolute; top: 0; left: 0; right: 0; bottom: 0;
    padding: 0 var(--sheet-cell-padding-x);
    line-height: var(--sheet-row-height);
    font-family: var(--sheet-font);
    font-size: var(--sheet-font-size);
    white-space: nowrap;
    pointer-events: none;
    color: var(--sheet-text);
  }
  .cell-input {
    width: 100%; height: 100%;
    border: none; outline: none;
    font-family: var(--sheet-font);
    font-size: inherit;
    padding: 0 var(--sheet-cell-padding-x);
    background: var(--sheet-surface);
    color: var(--sheet-text);
  }
  .cell-input.has-overlay { color: transparent; caret-color: var(--sheet-text); }

  .autocomplete-popup {
    position: fixed;
    background: var(--sheet-surface);
    border: 1px solid var(--sheet-border);
    border-radius: 4px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.12);
    padding: 2px 0;
    min-width: 140px;
    max-height: 180px;
    overflow-y: auto;
    z-index: 1000;
    font-size: 12px;
    font-family: var(--sheet-font);
  }
  .autocomplete-item {
    display: block; width: 100%;
    padding: 4px 10px;
    background: none; border: none;
    text-align: left;
    color: var(--sheet-text);
    font: inherit;
    cursor: pointer;
  }
  .autocomplete-item:hover, .autocomplete-item.active {
    background: var(--sheet-active-bg);
  }

  .cell-value {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--sheet-font);
    color: var(--sheet-text);
    width: 100%;
  }
  .cell-value.numeric { text-align: right; color: var(--sheet-accent); }
  .cell-value.boolean { text-align: center; color: var(--sheet-accent); }
  .cell-value.h-left { text-align: left; color: var(--sheet-text); }
  .cell-value.h-center { text-align: center; color: var(--sheet-text); }
  .cell-value.h-right { text-align: right; color: var(--sheet-text); }
  .cell-value.bold { font-weight: 700; }
  .cell-value.italic { font-style: italic; }
  .cell-value.underline { text-decoration: underline; }
  .cell-value.strikethrough { text-decoration: line-through; }
  .cell-value.underline.strikethrough { text-decoration: underline line-through; }
</style>

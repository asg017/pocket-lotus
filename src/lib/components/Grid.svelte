<script lang="ts">
  import {
    COLUMNS,
    ROWS,
    columnWidths,
    setColumnWidth,
  } from "../stores/columnWidths";
  import { markWorkbookDirty } from "../stores/persistence";
  import { cellsWritable } from "../stores/spreadsheet";
  import {
    measureColumnAutoFit,
    readAutoFitStyles,
  } from "../spreadsheet/autofit";
  import { formatValue } from "../spreadsheet/formatter";
  import Cell from "./Cell.svelte";
  import type { CellId } from "../spreadsheet/types";

  let gridContainer = $state<HTMLDivElement | null>(null);
  let resizing = $state<{ col: string; startX: number; startWidth: number } | null>(null);

  function handleResizeStart(e: MouseEvent, col: string) {
    e.preventDefault();
    e.stopPropagation();
    const width = $columnWidths[col];
    resizing = { col, startX: e.clientX, startWidth: width };
    window.addEventListener("mousemove", handleResizeMove);
    window.addEventListener("mouseup", handleResizeEnd);
    document.body.style.cursor = "col-resize";
  }

  function handleResizeMove(e: MouseEvent) {
    if (!resizing) return;
    const delta = e.clientX - resizing.startX;
    setColumnWidth(resizing.col, resizing.startWidth + delta);
  }

  function handleResizeEnd() {
    resizing = null;
    window.removeEventListener("mousemove", handleResizeMove);
    window.removeEventListener("mouseup", handleResizeEnd);
    document.body.style.cursor = "";
    markWorkbookDirty();
  }

  // Double-click the column-resize handle to size the column to fit
  // its widest visible value (or the header label, whichever is wider).
  // Padding + font + base size are read off the live grid container's
  // CSS variables so a theme swap genuinely affects the result.
  function handleResizeDblClick(e: MouseEvent, col: string) {
    e.preventDefault();
    e.stopPropagation();
    const styles = readAutoFitStyles(gridContainer);
    const cellMap = $cellsWritable;
    const width = measureColumnAutoFit(col, {
      rows: ROWS,
      getCell: (id) => cellMap.get(id as CellId),
      formatValue: (cell) =>
        cell.error ?? formatValue(cell.computedValue, cell.format),
      styles,
    });
    setColumnWidth(col, Math.ceil(width));
    markWorkbookDirty();
  }
</script>

<div class="grid" role="grid" bind:this={gridContainer}>
  <div class="header-row">
    <div class="corner"></div>
    {#each COLUMNS as col (col)}
      <div class="col-head" style="width:{$columnWidths[col]}px">
        <span>{col}</span>
        <button
          type="button"
          class="col-resize"
          onmousedown={(e) => handleResizeStart(e, col)}
          ondblclick={(e) => handleResizeDblClick(e, col)}
          aria-label="Resize column {col} (double-click to fit)"
          title="Drag to resize, double-click to fit"
        ></button>
      </div>
    {/each}
  </div>
  {#each ROWS as row (row)}
    <div class="data-row">
      <div class="row-head">{row}</div>
      {#each COLUMNS as col (col)}
        {@const id = `${col}${row}` as CellId}
        <div class="cell-wrap" style="width:{$columnWidths[col]}px">
          <Cell cellId={id} />
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .grid {
    overflow: auto;
    height: 100%;
    background: var(--sheet-surface);
    font-family: var(--sheet-font);
    font-size: var(--sheet-font-size);
    color: var(--sheet-text);
  }
  .header-row, .data-row {
    display: flex;
    align-items: stretch;
  }
  .header-row {
    position: sticky;
    top: 0;
    z-index: 5;
    background: var(--sheet-head-bg);
  }
  .corner {
    width: var(--sheet-row-head-width);
    flex-shrink: 0;
    border-right: 1px solid var(--sheet-border);
    border-bottom: 1px solid var(--sheet-border);
    background: var(--sheet-head-bg);
    position: sticky;
    left: 0;
    z-index: 6;
  }
  .col-head {
    flex-shrink: 0;
    height: var(--sheet-row-height);
    border-right: 1px solid var(--sheet-border);
    border-bottom: 1px solid var(--sheet-border);
    background: var(--sheet-head-bg);
    color: var(--sheet-head-text);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 500;
    user-select: none;
    position: relative;
  }
  .col-resize {
    position: absolute;
    right: -3px;
    top: 0;
    width: 6px;
    height: 100%;
    cursor: col-resize;
    z-index: 1;
    border: none;
    background: transparent;
    padding: 0;
  }
  .col-resize:hover {
    background: color-mix(in srgb, var(--sheet-accent) 35%, transparent);
  }
  .row-head {
    width: var(--sheet-row-head-width);
    flex-shrink: 0;
    height: var(--sheet-row-height);
    border-right: 1px solid var(--sheet-border);
    border-bottom: 1px solid var(--sheet-border);
    background: var(--sheet-head-bg);
    color: var(--sheet-head-text);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-right: 6px;
    user-select: none;
    position: sticky;
    left: 0;
    z-index: 4;
  }
  .cell-wrap {
    flex-shrink: 0;
    display: flex;
  }
</style>

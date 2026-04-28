<script lang="ts">
  import { get } from "svelte/store";
  import {
    selectedCell,
    selectedCells,
    cells,
    cellsWritable,
    undo,
    redo,
  } from "../stores/spreadsheet";
  import {
    applyFormat,
    toggleFormatFlag,
    clearAllFormat,
  } from "../formatCommands";
  import type { HAlign } from "../spreadsheet/types";

  let activeCell = $derived(
    $selectedCell ? $cellsWritable.get($selectedCell) : undefined,
  );
  let isBold = $derived(activeCell?.format.bold === true);
  let isItalic = $derived(activeCell?.format.italic === true);
  let isUnderline = $derived(activeCell?.format.underline === true);
  let isStrike = $derived(activeCell?.format.strikethrough === true);
  let textColor = $derived(activeCell?.format.textColor ?? "");
  let fillColor = $derived(activeCell?.format.fillColor ?? "");
  let hAlign = $derived<HAlign | "">(activeCell?.format.hAlign ?? "");

  // Disable when nothing is selected
  let disabled = $derived(!$selectedCell && $selectedCells.size === 0);

  function setAlign(a: HAlign) {
    applyFormat({ hAlign: hAlign === a ? undefined : a });
  }
  function setTextColor(e: Event) {
    const v = (e.target as HTMLInputElement).value;
    applyFormat({ textColor: v });
  }
  function setFillColor(e: Event) {
    const v = (e.target as HTMLInputElement).value;
    applyFormat({ fillColor: v });
  }
  function clearTextColor() { applyFormat({ textColor: undefined }); }
  function clearFillColor() { applyFormat({ fillColor: undefined }); }
</script>

<div class="toolbar">
  <button class="tb" title="Undo (⌘Z)" onclick={undo}>↶</button>
  <button class="tb" title="Redo (⌘⇧Z)" onclick={redo}>↷</button>
  <span class="divider"></span>
  <button class="tb" class:active={isBold} {disabled} title="Bold (⌘B)" onclick={() => toggleFormatFlag("bold")}><b>B</b></button>
  <button class="tb" class:active={isItalic} {disabled} title="Italic (⌘I)" onclick={() => toggleFormatFlag("italic")}><i>I</i></button>
  <button class="tb" class:active={isUnderline} {disabled} title="Underline (⌘U)" onclick={() => toggleFormatFlag("underline")}><u>U</u></button>
  <button class="tb" class:active={isStrike} {disabled} title="Strikethrough (⌘⇧X)" onclick={() => toggleFormatFlag("strikethrough")}><s>S</s></button>
  <span class="divider"></span>
  <label class="color-pick" title="Text color">
    <span class="swatch" style="border-color:{textColor || 'transparent'}">A</span>
    <input type="color" value={textColor || "#000000"} oninput={setTextColor} {disabled} />
    {#if textColor}<button class="clear" onclick={clearTextColor} aria-label="clear text color">×</button>{/if}
  </label>
  <label class="color-pick" title="Fill color">
    <span class="swatch fill" style="background:{fillColor || 'transparent'}"></span>
    <input type="color" value={fillColor || "#ffffff"} oninput={setFillColor} {disabled} />
    {#if fillColor}<button class="clear" onclick={clearFillColor} aria-label="clear fill color">×</button>{/if}
  </label>
  <span class="divider"></span>
  <button class="tb" class:active={hAlign === "left"} {disabled} title="Align left" onclick={() => setAlign("left")}>⇤</button>
  <button class="tb" class:active={hAlign === "center"} {disabled} title="Align center" onclick={() => setAlign("center")}>↔</button>
  <button class="tb" class:active={hAlign === "right"} {disabled} title="Align right" onclick={() => setAlign("right")}>⇥</button>
  <span class="divider"></span>
  <button class="tb" {disabled} title="Clear formatting (⌘\)" onclick={clearAllFormat}>clear</button>
</div>

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px 8px;
    border-bottom: 1px solid var(--sheet-border);
    background: var(--sheet-surface);
    font-family: var(--sheet-font);
    font-size: 13px;
    flex-shrink: 0;
  }
  .tb {
    min-width: 28px;
    height: 28px;
    padding: 0 6px;
    border: 1px solid transparent;
    border-radius: 3px;
    background: transparent;
    color: var(--sheet-text);
    cursor: pointer;
    font: inherit;
    line-height: 1;
  }
  .tb:hover:not(:disabled) { background: var(--sheet-hover-bg); }
  .tb.active { background: var(--sheet-active-bg); border-color: var(--sheet-border); }
  .tb:disabled { opacity: 0.4; cursor: default; }
  .divider {
    width: 1px;
    height: 20px;
    background: var(--sheet-border);
    margin: 0 4px;
  }
  .color-pick {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 28px;
    padding: 0 4px;
    border-radius: 3px;
    cursor: pointer;
  }
  .color-pick:hover { background: var(--sheet-hover-bg); }
  .color-pick input[type="color"] {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }
  .swatch {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 4px;
    border-bottom: 3px solid;
    font-weight: 700;
  }
  .swatch.fill {
    border: 1px solid var(--sheet-border);
    border-radius: 2px;
    width: 18px;
  }
  .clear {
    margin-left: 2px;
    width: 16px;
    height: 16px;
    border: none;
    background: transparent;
    color: var(--sheet-text-secondary);
    cursor: pointer;
    font-size: 14px;
    line-height: 1;
  }
</style>

<script lang="ts">
  import {
    cells,
    cellsWritable,
    selectedCell,
    editingCell,
    editValue,
    pushUndo,
  } from "../stores/spreadsheet";
  import { markCellDirty, flushSave } from "../stores/persistence";

  let inputRef = $state<HTMLInputElement | null>(null);

  // What's shown in the bar:
  //   - while editing → live $editValue
  //   - else → the active cell's raw value
  let displayValue = $derived.by(() => {
    if ($editingCell) return $editValue;
    if (!$selectedCell) return "";
    return $cellsWritable.get($selectedCell)?.rawValue ?? "";
  });

  function handleFocus() {
    if (!$selectedCell) return;
    if ($editingCell !== $selectedCell) {
      const raw = $cellsWritable.get($selectedCell)?.rawValue ?? "";
      editValue.set(raw);
      editingCell.set($selectedCell);
    }
  }

  function handleInput(e: Event) {
    const t = e.target as HTMLInputElement;
    editValue.set(t.value);
  }

  function commit() {
    const id = $selectedCell;
    if (!id) return;
    pushUndo();
    markCellDirty(id);
    cells.setCellValue(id, $editValue);
    void flushSave();
    editingCell.set(null);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
      inputRef?.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      editingCell.set(null);
      inputRef?.blur();
    }
  }
</script>

<div class="formula-bar">
  <span class="ref">{$selectedCell ?? ""}</span>
  <span class="fx">fx</span>
  <input
    bind:this={inputRef}
    type="text"
    class="formula-input"
    value={displayValue}
    placeholder={$selectedCell ? "" : "select a cell"}
    onfocus={handleFocus}
    oninput={handleInput}
    onkeydown={handleKeydown}
    onblur={() => { if ($editingCell) commit(); }}
    spellcheck="false"
    autocomplete="off"
  />
</div>

<style>
  .formula-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    border-top: 1px solid var(--sheet-border);
    border-bottom: 1px solid var(--sheet-border);
    background: var(--sheet-surface);
    font-family: var(--sheet-font);
    font-size: 13px;
  }
  .ref {
    min-width: 64px;
    padding: 2px 6px;
    border: 1px solid var(--sheet-border);
    border-radius: 3px;
    color: var(--sheet-text);
    background: var(--sheet-surface);
    text-align: center;
    user-select: none;
  }
  .fx {
    color: var(--sheet-text-secondary);
    font-style: italic;
    font-weight: 600;
  }
  .formula-input {
    flex: 1;
    border: none;
    outline: none;
    padding: 2px 4px;
    font-family: var(--sheet-font);
    font-size: 13px;
    background: transparent;
    color: var(--sheet-text);
  }
</style>

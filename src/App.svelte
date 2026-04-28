<script lang="ts">
  import { onMount } from "svelte";
  import {
    init,
    activeWorkbookId,
    workbookList,
  } from "./lib/stores/persistence";
  import { handleCopy, handleCut, handlePaste } from "./lib/sheetClipboard";
  import { clearClipboardMark } from "./lib/stores/clipboard";
  import { editingCell } from "./lib/stores/spreadsheet";
  import { get } from "svelte/store";
  import WorkbookSidebar from "./lib/components/WorkbookSidebar.svelte";
  import Toolbar from "./lib/components/Toolbar.svelte";
  import FormulaBar from "./lib/components/FormulaBar.svelte";
  import Grid from "./lib/components/Grid.svelte";

  let ready = $state(false);
  let bootError = $state<string | null>(null);

  onMount(async () => {
    try {
      await init();
      ready = true;
    } catch (e) {
      bootError = e instanceof Error ? e.message : String(e);
    }
  });

  // Document-level clipboard wiring. The handlers themselves guard
  // against firing while an <input> is focused, so workbook rename
  // and formula-bar edits keep their native paste behavior.
  $effect(() => {
    if (!ready) return;
    document.addEventListener("copy", handleCopy);
    document.addEventListener("cut", handleCut);
    document.addEventListener("paste", handlePaste);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("cut", handleCut);
      document.removeEventListener("paste", handlePaste);
      document.removeEventListener("keydown", handleEscape);
    };
  });

  // Esc clears the dashed clipboard marker (matches Google Sheets).
  function handleEscape(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    if (get(editingCell) !== null) return;
    clearClipboardMark();
  }

  let activeWb = $derived(
    $workbookList.find((w) => w.id === $activeWorkbookId) ?? null,
  );
</script>

<main>
  <WorkbookSidebar />
  <section class="workspace">
    {#if bootError}
      <div class="boot-error">
        <h2>Failed to load</h2>
        <pre>{bootError}</pre>
      </div>
    {:else if ready}
      <Toolbar />
      <FormulaBar />
      <header class="title-bar">
        <span class="title-dot" style="background:{activeWb?.color ?? '#ccc'}"></span>
        <span class="title">{activeWb?.name ?? ""}</span>
      </header>
      <div class="grid-host">
        {#key $activeWorkbookId}
          <Grid />
        {/key}
      </div>
    {:else}
      <div class="boot">Loading…</div>
    {/if}
  </section>
</main>

<style>
  main {
    display: flex;
    height: 100vh;
    width: 100vw;
    overflow: hidden;
    background: var(--sheet-bg);
    color: var(--sheet-text);
  }
  .workspace {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .title-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-bottom: 1px solid var(--sheet-border);
    background: var(--sheet-surface);
    font-family: var(--sheet-font);
    font-size: 13px;
    color: var(--sheet-text-secondary);
  }
  .title-dot { width: 10px; height: 10px; border-radius: 50%; }
  .title { color: var(--sheet-text); font-weight: 500; }
  .grid-host { flex: 1; overflow: hidden; min-height: 0; }
  .boot, .boot-error {
    padding: 24px;
    font-family: var(--sheet-font);
    color: var(--sheet-text-secondary);
  }
  .boot-error h2 { color: var(--sheet-error); margin: 0 0 8px; }
  .boot-error pre {
    background: var(--sheet-active-bg);
    padding: 12px;
    border-radius: 4px;
    overflow: auto;
  }
</style>

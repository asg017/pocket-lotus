<script lang="ts">
  import {
    activeWorkbookId,
    workbookList,
    createWorkbook,
    openWorkbook,
    deleteWorkbook,
    renameWorkbook,
  } from "../stores/persistence";
  import type { WorkbookMeta } from "../stores/persistence";

  let renamingId = $state<string | null>(null);
  let renameValue = $state("");

  async function newWorkbook() {
    await createWorkbook("Untitled");
  }

  function openIfNotActive(id: string) {
    if ($activeWorkbookId === id) return;
    void openWorkbook(id);
  }

  async function confirmDelete(wb: WorkbookMeta, e: MouseEvent) {
    e.stopPropagation();
    const ok = confirm(`Delete "${wb.name}"? This can't be undone.`);
    if (!ok) return;
    await deleteWorkbook(wb.id);
  }

  function startRename(wb: WorkbookMeta, e: MouseEvent) {
    e.stopPropagation();
    renamingId = wb.id;
    renameValue = wb.name;
  }

  async function commitRename(wb: WorkbookMeta) {
    if (renameValue.trim() && renameValue !== wb.name) {
      await renameWorkbook(wb.id, renameValue.trim());
    }
    renamingId = null;
  }
</script>

<aside class="sidebar">
  <button class="new-wb" onclick={newWorkbook}>+ New workbook</button>
  <ul class="wb-list">
    {#each $workbookList as wb (wb.id)}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <li
        class="wb"
        class:active={wb.id === $activeWorkbookId}
        onclick={() => openIfNotActive(wb.id)}
      >
        <span class="dot" style="background:{wb.color}"></span>
        {#if renamingId === wb.id}
          <!-- svelte-ignore a11y_autofocus -->
          <input
            class="wb-rename"
            bind:value={renameValue}
            onblur={() => commitRename(wb)}
            onkeydown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") { renamingId = null; }
            }}
            autofocus
            onclick={(e) => e.stopPropagation()}
          />
        {:else}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <span class="wb-name" ondblclick={(e) => startRename(wb, e)} role="textbox" tabindex="-1">{wb.name}</span>
        {/if}
        <button
          class="wb-delete"
          aria-label="Delete workbook"
          title="Delete"
          onclick={(e) => confirmDelete(wb, e)}
        >×</button>
      </li>
    {/each}
  </ul>
</aside>

<style>
  .sidebar {
    width: 220px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    border-right: 1px solid var(--sheet-border);
    background: var(--sheet-side-bg);
    color: var(--sheet-text);
    font-family: var(--sheet-font);
    font-size: 13px;
    overflow: hidden;
  }
  .new-wb {
    margin: 10px;
    padding: 8px 10px;
    border: 1px dashed var(--sheet-border);
    background: transparent;
    color: var(--sheet-text);
    border-radius: 4px;
    cursor: pointer;
    font: inherit;
    text-align: left;
  }
  .new-wb:hover { background: var(--sheet-hover-bg); border-style: solid; }

  .wb-list {
    list-style: none;
    margin: 0;
    padding: 0 6px;
    overflow-y: auto;
    flex: 1;
  }
  .wb {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 4px;
    cursor: pointer;
    user-select: none;
    margin-bottom: 2px;
  }
  .wb:hover { background: var(--sheet-hover-bg); }
  .wb.active { background: var(--sheet-active-bg); }
  .dot {
    width: 10px; height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .wb-name {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .wb-rename {
    flex: 1;
    border: 1px solid var(--sheet-accent);
    background: var(--sheet-surface);
    color: var(--sheet-text);
    padding: 2px 4px;
    font: inherit;
    border-radius: 2px;
  }
  .wb-delete {
    visibility: hidden;
    border: none;
    background: transparent;
    color: var(--sheet-text-secondary);
    cursor: pointer;
    font-size: 16px;
    line-height: 1;
    padding: 0 4px;
  }
  .wb:hover .wb-delete, .wb.active .wb-delete { visibility: visible; }
  .wb-delete:hover { color: var(--sheet-error); }
</style>

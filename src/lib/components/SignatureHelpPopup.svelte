<script lang="ts">
  import type { FnInfo } from "../spreadsheet/formula-helpers";
  import { anchorTo } from "../actions/anchorTo";

  let {
    info,
    argIndex,
    getAnchor,
  }: {
    info: FnInfo;
    argIndex: number;
    getAnchor: () => HTMLElement | null;
  } = $props();

  function isActive(index: number, argIdx: number, params: FnInfo["params"]) {
    if (index === argIdx) return true;
    const last = params.length - 1;
    if (index === last && params[last].repeatable && argIdx >= last) return true;
    return false;
  }
</script>

<div
  class="signature-popup"
  use:anchorTo={{ getAnchor, placement: "above" }}
  role="tooltip"
>
  <div class="signature">
    <span class="fn-name">{info.name}</span
    >(<!--
   -->{#each info.params as p, i (i)}<span
        class="param"
        class:active={isActive(i, argIndex, info.params)}
        class:optional={p.optional}
        >{p.repeatable ? "…" : ""}{p.name}{p.optional && !p.repeatable ? "?" : ""}</span
      >{#if i < info.params.length - 1},
      {/if}{/each}<!--
 -->)
  </div>
  {#if info.summary}
    <div class="summary">{info.summary}</div>
  {/if}
</div>

<style>
  .signature-popup {
    position: fixed;
    z-index: 1000;
    background: #202124;
    color: #fff;
    border-radius: 4px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
    padding: 6px 10px;
    font-size: 12px;
    max-width: 360px;
    pointer-events: none;
    transform: translateY(-100%) translateY(-4px);
  }
  .signature {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .fn-name { font-weight: 600; }
  .param.optional { opacity: 0.72; }
  .param.active { font-weight: 700; text-decoration: underline; opacity: 1; }
  .summary {
    margin-top: 3px;
    color: rgba(255, 255, 255, 0.72);
    line-height: 1.35;
  }
</style>

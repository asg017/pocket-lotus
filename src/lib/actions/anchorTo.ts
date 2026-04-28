/**
 * Svelte action — pin a fixed-positioned popover to a moving anchor.
 * Lifted unchanged from datasette-sheets; same right-edge clamp, same
 * scroll/resize/anchor-resize handling.
 */
import { tick } from "svelte";

export type AnchorPlacement = "below" | "above";

export interface AnchorToOptions {
  getAnchor: () => HTMLElement | null;
  placement?: AnchorPlacement;
}

const VIEWPORT_MARGIN = 4;

export function anchorTo(node: HTMLElement, opts: AnchorToOptions) {
  let getAnchor = opts.getAnchor;
  let placement: AnchorPlacement = opts.placement ?? "below";
  let anchorObserver: ResizeObserver | null = null;
  let observedAnchor: HTMLElement | null = null;

  function reposition() {
    const a = getAnchor();
    if (!a) return;
    const r = a.getBoundingClientRect();
    const top = placement === "above" ? r.top : r.bottom;
    let left = r.left;
    const popWidth = node.offsetWidth;
    if (popWidth > 0) {
      const maxLeft = window.innerWidth - popWidth - VIEWPORT_MARGIN;
      if (left > maxLeft) left = Math.max(VIEWPORT_MARGIN, maxLeft);
    }
    node.style.top = `${top}px`;
    node.style.left = `${left}px`;
    if (a !== observedAnchor) {
      if (anchorObserver) anchorObserver.disconnect();
      anchorObserver = new ResizeObserver(reposition);
      anchorObserver.observe(a);
      observedAnchor = a;
    }
  }

  reposition();
  const raf = requestAnimationFrame(reposition);
  tick().then(reposition);
  window.addEventListener("scroll", reposition, true);
  window.addEventListener("resize", reposition);

  return {
    update(next: AnchorToOptions) {
      getAnchor = next.getAnchor;
      placement = next.placement ?? "below";
      reposition();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      if (anchorObserver) anchorObserver.disconnect();
    },
  };
}

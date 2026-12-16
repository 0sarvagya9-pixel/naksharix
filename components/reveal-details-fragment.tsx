"use client";

import { useEffect } from "react";

/** Reveal and focus a fragment selected through the App Router.
 * Streaming/hydration may insert or replace the target after the hash changes,
 * and WebKit can defer the layout of newly opened details. Retry against the
 * current DOM for a bounded interval, cancelling on any later visitor gesture.
 */
export function RevealDetailsFragment({ idPrefix }: { idPrefix: string }) {
  useEffect(() => {
    let timer: number | undefined;
    let generation = 0;
    function cancel() {
      generation++;
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
    }
    function reveal() {
      cancel();
      const hash = window.location.hash;
      let id: string;
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
      if (!id.startsWith(idPrefix)) return;

      const current = generation;
      const deadline = performance.now() + 2500;
      let lastTarget: HTMLElement | null = null;
      let stableFocus = 0;
      const move = () => {
        timer = undefined;
        if (current !== generation || window.location.hash !== hash) return;

        // Resolve again on each attempt: a streamed or hydrated subtree can
        // replace the original heading, even after it has appeared in the DOM.
        const target = document.getElementById(id);
        if (target !== lastTarget) {
          lastTarget = target;
          stableFocus = 0;
        }
        if (target?.isConnected) {
          for (let details = target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
            if (!details.open) {
              details.open = true;
              stableFocus = 0;
            }
          }
          if (target.getClientRects().length) {
            if (stableFocus === 0 || document.activeElement !== target) {
              target.scrollIntoView({ block: "start", behavior: "instant" });
              target.focus({ preventScroll: true });
            }
            // Confirm focus across multiple task turns rather than stopping
            // during the first transient focus in native fragment navigation.
            stableFocus = document.activeElement === target ? stableFocus + 1 : 0;
            if (stableFocus >= 3) return;
          } else {
            stableFocus = 0;
          }
        }
        if (performance.now() < deadline) timer = window.setTimeout(move, 50);
      };
      timer = window.setTimeout(move, 0);
    }

    window.addEventListener("hashchange", reveal);
    window.addEventListener("pointerdown", cancel, true);
    window.addEventListener("keydown", cancel, true);
    // The parser bootstrap can stop once this route has attached its listener.
    if (idPrefix === "observance-") window.dispatchEvent(new Event("naksharix:festival-fragment-hydrated"));
    reveal();
    return () => {
      cancel();
      window.removeEventListener("hashchange", reveal);
      window.removeEventListener("pointerdown", cancel, true);
      window.removeEventListener("keydown", cancel, true);
    };
  }, [idPrefix]);

  return null;
}

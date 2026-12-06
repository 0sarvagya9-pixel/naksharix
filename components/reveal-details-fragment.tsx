"use client";

import { useEffect } from "react";

/** Reveal and focus a fragment selected through the App Router.
 * WebKit can defer the visibility/layout update of newly opened details.
 * Wait for the revealed layout and retry focus briefly, without stealing focus
 * from a subsequent visitor gesture or navigating away from the chosen hash.
 */
export function RevealDetailsFragment({ idPrefix }: { idPrefix: string }) {
  useEffect(() => {
    let frame = 0;
    let generation = 0;
    function cancel() {
      generation++;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }
    function reveal() {
      cancel();
      const hash = window.location.hash;
      let id: string;
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
      if (!id.startsWith(idPrefix)) return;
      const target = document.getElementById(id);
      if (!target) return;

      for (let details = target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
        details.open = true;
      }
      const current = generation;
      let attempts = 0;
      const move = () => {
        frame = 0;
        if (current !== generation || window.location.hash !== hash || !target.isConnected) return;
        // Reading layout after opening all ancestor details allows Safari to
        // make the fragment focusable before attempting programmatic focus.
        if (target.getClientRects().length) {
          target.scrollIntoView({ block: "start", behavior: "instant" });
          target.focus({ preventScroll: true });
          if (document.activeElement === target) return;
        }
        if (++attempts < 5) frame = requestAnimationFrame(move);
      };
      frame = requestAnimationFrame(move);
    }

    window.addEventListener("hashchange", reveal);
    window.addEventListener("pointerdown", cancel, true);
    window.addEventListener("keydown", cancel, true);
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

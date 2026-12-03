"use client";

import { useEffect } from "react";

/** Reveal and focus the fragment selected by a visitor arriving through the App Router. */
export function RevealDetailsFragment({ idPrefix }: { idPrefix: string }) {
  useEffect(() => {
    function reveal() {
      const id = window.location.hash.slice(1);
      if (!id.startsWith(idPrefix)) return;
      const target = document.getElementById(id);
      if (!target) return;

      for (let details = target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
        details.open = true;
      }
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }

    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [idPrefix]);

  return null;
}

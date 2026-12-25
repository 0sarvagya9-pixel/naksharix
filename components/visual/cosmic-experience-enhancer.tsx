"use client";

import { useEffect } from "react";

/**
 * Progressive scroll-progress indicator and subtle below-the-fold reveal observer.
 * Zero layout impact and no-ops cleanly under prefers-reduced-motion: reduce.
 */
export function CosmicExperienceEnhancer() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const scrollTop = window.scrollY || root.scrollTop || 0;
      const scrollable = Math.max(1, root.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, scrollTop / scrollable));
      root.style.setProperty("--nx-scroll-progress", ratio.toFixed(4));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (!reduced && "IntersectionObserver" in window) {
      const candidates = Array.from(
        document.querySelectorAll<HTMLElement>(".nx-a-card, .nx-a-extra-card, .nx-cosmic-reveal")
      );
      const belowFold = candidates.filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92);
      if (belowFold.length > 0) {
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                entry.target.classList.remove("nx-reveal-pending");
                entry.target.classList.add("nx-reveal-visible");
                observer?.unobserve(entry.target);
              }
            }
          },
          { rootMargin: "0px 0px -40px 0px", threshold: 0.08 }
        );
        for (const el of belowFold) {
          el.classList.add("nx-reveal-pending");
          observer.observe(el);
        }
      }
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      observer?.disconnect();
    };
  }, []);

  return <div aria-hidden="true" className="nx-scroll-progress" />;
}

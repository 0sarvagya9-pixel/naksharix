import { BrandLogo } from "@/components/brand-logo";
import styles from "./cosmic-loader.module.css";

export function CosmicLoader({ label = "Aligning your stars" }: { label?: string }) {
  return (
    <div className={`grid place-items-center px-4 ${styles.viewport}`} role="status">
      <div className="text-center">
        <div className="relative mx-auto mb-8 h-36 w-36">
          <div
            aria-hidden="true"
            className={`absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.22),transparent_68%)] ${styles.halo}`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full border border-[#D4AF37]/50 ${styles.orbit} ${styles.outer}`}
          >
            <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#b78031] shadow-[0_0_10px_rgba(183,128,49,0.75)]" />
          </div>
          <div
            aria-hidden="true"
            className={`absolute inset-3 rounded-full border border-[#7a1526]/40 ${styles.orbit}`}
          >
            <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#7a1526]" />
          </div>
          <div
            aria-hidden="true"
            className={`absolute inset-7 rounded-full border border-primary/50 ${styles.orbit} ${styles.reverse}`}
          />
          <div className="absolute inset-0 grid place-items-center">
            <BrandLogo compact />
          </div>
        </div>
        <p className="font-cinzel text-xl font-bold text-foreground">{label}</p>
        <p className="mt-2 text-sm naksh-muted-text">Unlock Your Cosmic Destiny</p>
        <div aria-hidden="true" className="mx-auto mt-4 h-1 w-32 overflow-hidden rounded-full bg-[#e9dfd3]">
          <div className="nx-shimmer-track h-full w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}

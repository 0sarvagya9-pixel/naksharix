import { BrandLogo } from "@/components/brand-logo";
import styles from "./cosmic-loader.module.css";

export function CosmicLoader({ label = "Aligning your stars" }: { label?: string }) {
  return (
    <div className={`grid place-items-center px-4 ${styles.viewport}`} role="status">
      <div className="text-center">
        <div className="relative mx-auto mb-8 h-32 w-32">
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full border border-[#D4AF37]/45 ${styles.orbit}`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-5 rounded-full border border-primary/50 ${styles.orbit} ${styles.reverse}`}
          />
          <div className="absolute inset-0 grid place-items-center">
            <BrandLogo compact />
          </div>
        </div>
        <p className="font-cinzel text-xl font-bold text-foreground">{label}</p>
        <p className="mt-2 text-sm naksh-muted-text">Unlock Your Cosmic Destiny</p>
      </div>
    </div>
  );
}

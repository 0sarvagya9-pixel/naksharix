"use client";

import { motion, useReducedMotion } from "framer-motion";
import { zodiacSigns } from "@/lib/astrology/constants";

export function ZodiacWheel() {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative mx-auto aspect-square w-full max-w-lg">
      <motion.div
        className="absolute inset-0 rounded-full border border-[#D4AF37]/50 bg-[#061D3C]/85 shadow-[0_0_40px_rgba(212,175,55,0.16)]"
        animate={prefersReduced ? undefined : { rotate: 360 }}
        transition={prefersReduced ? undefined : { duration: 44, repeat: Infinity, ease: "linear" }}
      >
        {zodiacSigns.map((sign, index) => {
          const angle = (index / zodiacSigns.length) * 360;
          return (
            <div
              key={sign}
              className="absolute left-1/2 top-1/2 w-24 -translate-x-1/2 -translate-y-1/2 text-center text-xs font-semibold text-[#F6E7C8]"
              style={{ transform: `rotate(${angle}deg) translateY(-190px) rotate(${-angle}deg)` }}
            >
              {sign}
            </div>
          );
        })}
      </motion.div>
      <motion.div
        aria-hidden="true"
        className="absolute inset-10 rounded-full border border-dashed border-[#D4AF37]/40"
        animate={prefersReduced ? undefined : { rotate: -360 }}
        transition={prefersReduced ? undefined : { duration: 28, repeat: Infinity, ease: "linear" }}
      >
        <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#FFE29D] shadow-[0_0_10px_#FFE29D]" />
      </motion.div>
      <div className="absolute inset-16 grid place-items-center rounded-full border border-[#D4AF37]/45 bg-[#02112C]/92 text-center text-[#FFF8EE]">
        <div>
          <p className="text-sm font-medium text-[#E5C98E]">AI Kundli Engine</p>
          <p className="mt-2 text-4xl font-bold text-white">360°</p>
        </div>
      </div>
    </div>
  );
}

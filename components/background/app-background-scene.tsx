"use client";

import React from "react";
import "@/app/cosmic-visual-experience.css";
import { CosmicExperienceEnhancer } from "@/components/visual/cosmic-experience-enhancer";
import { PremiumCosmicBackground } from "./premium-cosmic-background";

export function AppBackgroundScene() {
  return (
    <>
      <PremiumCosmicBackground />
      <CosmicExperienceEnhancer />
    </>
  );
}
"use client";

import React from "react";

export type ZodiacSignId =
  | "aries"
  | "taurus"
  | "gemini"
  | "cancer"
  | "leo"
  | "virgo"
  | "libra"
  | "scorpio"
  | "sagittarius"
  | "capricorn"
  | "aquarius"
  | "pisces";

interface ZodiacIconProps {
  id: ZodiacSignId;
  size?: number;
  className?: string;
}

/**
 * Custom antique-gold geometric vector glyphs for all 12 Vedic Rashis.
 * Uniform stroke weight (1.8) and round joins eliminate inconsistent browser emojis.
 */
export function ZodiacIcon({ id, size = 18, className = "" }: ZodiacIconProps) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };

  switch (id) {
    case "aries":
      return (
        <svg {...shared}>
          <path d="M12 20V10" />
          <path d="M12 10C12 6.5 9.2 4 6.5 4.2C4.2 4.4 3.5 6.8 5.2 8.2" />
          <path d="M12 10C12 6.5 14.8 4 17.5 4.2C19.8 4.4 20.5 6.8 18.8 8.2" />
        </svg>
      );
    case "taurus":
      return (
        <svg {...shared}>
          <circle cx="12" cy="14.5" r="5" />
          <path d="M6.5 4.5C7 8 9.2 9.5 12 9.5C14.8 9.5 17 8 17.5 4.5" />
        </svg>
      );
    case "gemini":
      return (
        <svg {...shared}>
          <path d="M5 5.5C8.5 7 15.5 7 19 5.5" />
          <path d="M5 18.5C8.5 17 15.5 17 19 18.5" />
          <path d="M9 6.5V17.5" />
          <path d="M15 6.5V17.5" />
        </svg>
      );
    case "cancer":
      return (
        <svg {...shared}>
          <circle cx="7.5" cy="9" r="2.7" />
          <path d="M8.5 6.5C13 5.5 17.5 7 19.5 10" />
          <circle cx="16.5" cy="15" r="2.7" />
          <path d="M15.5 17.5C11 18.5 6.5 17 4.5 14" />
        </svg>
      );
    case "leo":
      return (
        <svg {...shared}>
          <circle cx="7.5" cy="14.5" r="2.8" />
          <path d="M9.6 12.6C10.5 8 13.5 5 16.5 5.5C19 5.9 19.5 8.8 17.5 12.5C16 15.3 15.5 17.8 17.5 18.6C19 19.2 20.3 18.2 20.5 16.8" />
        </svg>
      );
    case "virgo":
      return (
        <svg {...shared}>
          <path d="M5 5V16" />
          <path d="M5 8.5C5.8 6 8.8 6 9.5 8.5V16" />
          <path d="M9.5 8.5C10.3 6 13.3 6 14 8.5V16.5C14 18.3 15.5 19.5 17.5 19.5" />
          <path d="M14 10C16 8 19 8.5 19.2 11.2C19.4 14 16 17 12.5 19.2" />
        </svg>
      );
    case "libra":
      return (
        <svg {...shared}>
          <path d="M4.5 18H19.5" />
          <path d="M4.5 14H8.2C7.8 12.8 8 10.5 9.2 9C10.6 7.4 13.4 7.4 14.8 9C16 10.5 16.2 12.8 15.8 14H19.5" />
        </svg>
      );
    case "scorpio":
      return (
        <svg {...shared}>
          <path d="M4.5 5V15" />
          <path d="M4.5 8.5C5.3 6 8.3 6 9 8.5V15" />
          <path d="M9 8.5C9.8 6 12.8 6 13.5 8.5V15.5C13.5 17.5 15 18.5 17.2 17.8L19.5 16" />
          <path d="M17.2 14.8L19.8 15.8L18.8 18.4" />
        </svg>
      );
    case "sagittarius":
      return (
        <svg {...shared}>
          <path d="M5.5 18.5L18.5 5.5" />
          <path d="M12.5 5.5H18.5V11.5" />
          <path d="M7.5 11.5L12.5 16.5" />
        </svg>
      );
    case "capricorn":
      return (
        <svg {...shared}>
          <path d="M5 6L8.2 15.5L11.5 6.5" />
          <path d="M11.5 9.5C12.5 7 15.2 6.8 16 9V16C16 18 14.5 19.3 12.8 19" />
          <circle cx="17.2" cy="14.5" r="2.6" />
        </svg>
      );
    case "aquarius":
      return (
        <svg {...shared}>
          <path d="M4 9.5L7 6.8L10 9.5L13 6.8L16 9.5L19 6.8" />
          <path d="M4 16L7 13.3L10 16L13 13.3L16 16L19 13.3" />
        </svg>
      );
    case "pisces":
      return (
        <svg {...shared}>
          <path d="M6.5 4.5C9.5 8 9.5 16 6.5 19.5" />
          <path d="M17.5 4.5C14.5 8 14.5 16 17.5 19.5" />
          <path d="M4.5 12H19.5" />
        </svg>
      );
  }
}

export function CelestialEmblem({
  variant,
  size = 24,
  className = "",
}: {
  variant: "zodiac" | "compass" | "calendar";
  size?: number;
  className?: string;
}) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };

  if (variant === "zodiac") {
    return (
      <svg {...shared}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3V8M12 16V21M3 12H8M16 12H21" />
      </svg>
    );
  }

  if (variant === "compass") {
    return (
      <svg {...shared}>
        <polygon points="12 2.5 21.5 12 12 21.5 2.5 12" />
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.5V8.8M12 15.2V21.5" />
      </svg>
    );
  }

  return (
    <svg {...shared}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5C14.5 7 14.5 17 12 20.5" />
      <path d="M3.5 12H20.5" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}

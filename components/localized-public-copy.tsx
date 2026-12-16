"use client";
import { useMemo } from "react";
import { useLanguage } from "@/components/language-provider";
import { createPublicCopyFormatter } from "@/lib/localization/public-copy-formatter";
export function usePublicCopy(){
  const {locale,preview,previewEnabled,publicCopyPacks}=useLanguage();
  return useMemo(()=>createPublicCopyFormatter(locale,preview,previewEnabled,publicCopyPacks),[locale,preview,previewEnabled,publicCopyPacks]);
}

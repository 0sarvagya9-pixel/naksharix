"use client";
import { useLanguage } from "@/components/language-provider";
import { createPublicCopy } from "@/lib/localization/public-copy";
export function usePublicCopy(){
  const {locale,preview,previewEnabled}=useLanguage();
  return createPublicCopy(locale,preview,previewEnabled);
}

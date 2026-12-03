"use client";

import { useEffect } from "react";
import { useLanguage } from "@/components/language-provider";

function supportsDeployedWorker() {
  return "serviceWorker" in navigator && process.env.NODE_ENV === "production" &&
    !["localhost", "127.0.0.1"].includes(window.location.hostname);
}

export function PwaRegister() {
  const { locale } = useLanguage();
  useEffect(() => {
    if (supportsDeployedWorker()) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!supportsDeployedWorker()) return;
    // A first-time registration has no active worker until install completes.
    // A language switch during installation supersedes the previous value.
    let current = true;
    const shareLanguage = (worker: ServiceWorker | null) => {
      if (current) worker?.postMessage({type: "naksharix-push-locale", locale});
    };
    const controllerChanged = () => shareLanguage(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", controllerChanged);
    navigator.serviceWorker.ready.then(registration => shareLanguage(registration.active)).catch(() => undefined);
    return () => {
      current = false;
      navigator.serviceWorker.removeEventListener("controllerchange", controllerChanged);
    };
  }, [locale]);

  return null;
}

"use client";

import type { WorkboxLifecycleWaitingEvent } from "workbox-window";
import { Workbox } from "workbox-window";

import { appPath } from "@/lib/base-path";
import { STRINGS } from "@/lib/strings/en";

export interface PwaRegistrationCallbacks {
  onUpdateWaiting(update: () => void): void;
  onError(message: string): void;
}

export function registerPwa({
  onUpdateWaiting,
  onError,
}: PwaRegistrationCallbacks): () => void {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
    return () => undefined;
  }

  const workbox = new Workbox(appPath("/sw.js"), {
    scope: appPath("/"),
  });
  let reloadOnControl = false;

  const handleWaiting = (event: WorkboxLifecycleWaitingEvent) => {
    onUpdateWaiting(() => {
      reloadOnControl = true;
      event.sw?.postMessage({ type: "SKIP_WAITING" });
    });
  };

  const handleControlling = () => {
    if (reloadOnControl) {
      window.location.reload();
    }
  };

  workbox.addEventListener("waiting", handleWaiting);
  workbox.addEventListener("controlling", handleControlling);

  const register = async () => {
    try {
      await workbox.register();
    } catch {
      onError(STRINGS.pwa.registrationWarning);
    }
  };

  if (document.readyState === "complete") {
    void register();
  } else {
    window.addEventListener("load", register, { once: true });
  }

  return () => {
    window.removeEventListener("load", register);
  };
}

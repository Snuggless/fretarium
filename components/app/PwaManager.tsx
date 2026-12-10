"use client";

import { useEffect, useState } from "react";

import { registerPwa } from "@/lib/pwa/register";
import { STRINGS } from "@/lib/strings/en";

export function PwaManager() {
  const [update, setUpdate] = useState<(() => void) | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(
    () =>
      registerPwa({
        onUpdateWaiting: (applyUpdate) => setUpdate(() => applyUpdate),
        onError: setWarning,
      }),
    [],
  );

  if (update) {
    return (
      <aside className="pwa-banner" role="status">
        <div>
          <strong>{STRINGS.pwa.title}</strong>
          <p>{STRINGS.pwa.body}</p>
        </div>
        <button className="button button-primary" type="button" onClick={update}>
          {STRINGS.pwa.update}
        </button>
      </aside>
    );
  }

  if (warning) {
    return (
      <aside className="pwa-banner" role="alert">
        <p>{warning}</p>
        <button
          className="icon-button"
          type="button"
          aria-label={STRINGS.state.dismiss}
          onClick={() => setWarning(null)}
        >
          ×
        </button>
      </aside>
    );
  }

  return null;
}

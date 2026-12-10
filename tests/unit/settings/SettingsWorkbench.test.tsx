import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { AppStateProvider } from "@/components/app/AppStateProvider";
import { SettingsWorkbench } from "@/components/settings/SettingsWorkbench";
import { cloneState } from "@/lib/state/defaults";
import { STATE_STORAGE_KEY } from "@/lib/storage/repository";

function renderSettings() {
  return render(
    <AppStateProvider>
      <SettingsWorkbench />
    </AppStateProvider>,
  );
}

describe("SettingsWorkbench", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  it("applies global tuning and theme settings", async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.selectOptions(screen.getByLabelText("Tuning"), "drop-d");
    await user.click(screen.getByRole("radio", { name: "Dark" }));

    await waitFor(() => {
      const persisted = JSON.parse(localStorage.getItem(STATE_STORAGE_KEY) ?? "{}");
      expect(persisted.settings.tuning.id).toBe("drop-d");
      expect(persisted.settings.theme).toBe("dark");
    });
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("retains the previous tuning when custom note validation fails", async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.selectOptions(screen.getByLabelText("Tuning"), "custom");
    const lowString = screen.getByLabelText("String 1");
    await user.clear(lowString);
    await user.type(lowString, "H2");
    await user.click(screen.getByRole("button", { name: "Apply custom tuning" }));

    expect(screen.getByRole("alert")).toHaveTextContent("tuning.strings[0]");
    expect(localStorage.getItem(STATE_STORAGE_KEY) ?? "").not.toContain("Bad custom");
  });

  it("resets trainer statistics without removing progressions", async () => {
    const user = userEvent.setup();
    const state = cloneState();
    state.trainer = {
      attempts: 8,
      correct: 6,
      currentStreak: 2,
      bestStreak: 4,
      updatedAt: "2026-12-10T00:00:00.000Z",
    };
    state.progressions = [
      {
        id: "keep-me",
        name: "Keep me",
        chords: [
          {
            id: "a-major",
            chord: { id: "A-maj", root: 9, quality: "maj" },
          },
        ],
        settingsSnapshot: state.settings,
        updatedAt: "2026-12-10T00:00:00.000Z",
      },
    ];
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
    renderSettings();

    await user.click(screen.getByRole("button", { name: "Reset trainer statistics" }));
    await user.click(screen.getByRole("button", { name: "Yes, reset now" }));

    await waitFor(() => {
      const persisted = JSON.parse(localStorage.getItem(STATE_STORAGE_KEY) ?? "{}");
      expect(persisted.trainer.attempts).toBe(0);
      expect(persisted.progressions).toHaveLength(1);
    });
  });

  it("rejects malformed import JSON without changing saved data", async () => {
    const user = userEvent.setup();
    const original = cloneState();
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(original));
    renderSettings();

    await user.upload(
      screen.getByLabelText("Import JSON"),
      new File(["{bad"], "fretarium.json", { type: "application/json" }),
    );

    expect(await screen.findByText(/selected import is invalid/u)).toBeVisible();
    expect(JSON.parse(localStorage.getItem(STATE_STORAGE_KEY) ?? "{}")).toEqual(
      original,
    );
  });
});

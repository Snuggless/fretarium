import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { AppStateProvider } from "@/components/app/AppStateProvider";
import { ChordsWorkbench } from "@/components/chords/ChordsWorkbench";
import { SavedProgressionView } from "@/components/chords/SavedProgressionView";
import { createProgressionChord } from "@/lib/progressions";
import { cloneState } from "@/lib/state/defaults";
import { generateChordVoicings } from "@/lib/theory";

function renderWorkbench() {
  return render(
    <AppStateProvider>
      <ChordsWorkbench />
    </AppStateProvider>,
  );
}

async function waitForHydration() {
  await waitFor(() =>
    expect(screen.getByRole("main", { name: "Chords & progressions" })).toHaveAttribute(
      "data-hydrated",
      "true",
    ),
  );
}

describe("Chord workbench", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("keeps a flat launch context local while saving it in the progression snapshot", async () => {
    const user = userEvent.setup();
    window.history.replaceState(
      null,
      "",
      "/chords/?key=Db&mode=major&template=I-V-vi-IV",
    );
    renderWorkbench();
    await waitForHydration();

    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Flats" })).toBeChecked(),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("list", { name: "Progression chord order" }).children,
      ).toHaveLength(4),
    );
    await user.click(screen.getByRole("button", { name: "Save progression" }));

    await waitFor(() => {
      const state = JSON.parse(
        window.localStorage.getItem("fretarium:state") ?? "{}",
      ) as {
        settings: { accidentalPreference: string };
        progressions: Array<{
          settingsSnapshot: { accidentalPreference: string };
        }>;
      };
      expect(state.settings.accidentalPreference).toBe("sharp");
      expect(state.progressions[0]?.settingsSnapshot.accidentalPreference).toBe("flat");
    });
  });

  it("offers all roots and qualities, edits order, and persists a selected voicing", async () => {
    const user = userEvent.setup();
    renderWorkbench();
    await waitForHydration();

    expect(screen.getByLabelText("Root").querySelectorAll("option")).toHaveLength(12);
    expect(screen.getByLabelText("Quality").querySelectorAll("option")).toHaveLength(
      18,
    );

    await user.click(screen.getByRole("button", { name: "Add chord" }));
    const ordered = screen.getByRole("list", {
      name: "Progression chord order",
    });
    expect(within(ordered).getByText("C Major")).toBeInTheDocument();
    expect(screen.getAllByTestId("voicing-card")).toHaveLength(12);
    expect(
      screen.getByText(
        "Showing 12 of 1430 filtered results from 1430 complete results",
      ),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Difficulty"), "hard");
    expect(screen.getByText("1 active filter")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(screen.getByLabelText("Difficulty")).toHaveValue("all");

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Page 2 of 120")).toBeInTheDocument();
    const selectButtons = screen.getAllByRole("button", {
      name: "Select this voicing",
    });
    await user.click(selectButtons[0]!);
    expect(within(ordered).getByText("Saved voicing")).toBeInTheDocument();

    const nameInput = screen.getByLabelText("Progression name");
    await user.clear(nameInput);
    await user.type(nameInput, "Morning shapes");
    await user.click(screen.getByRole("button", { name: "Save progression" }));

    await waitFor(() => {
      const raw = window.localStorage.getItem("fretarium:state");
      expect(raw).not.toBeNull();
      const persisted = JSON.parse(raw ?? "{}") as {
        progressions: Array<{
          name: string;
          chords: Array<{ selectedVoicingId?: string }>;
        }>;
      };
      expect(persisted.progressions).toHaveLength(1);
      expect(persisted.progressions[0]?.name).toBe("Morning shapes");
      expect(persisted.progressions[0]?.chords[0]?.selectedVoicingId).toBeTruthy();
    });

    await user.click(screen.getByRole("button", { name: "New progression" }));
    await user.click(screen.getByRole("button", { name: "View progression" }));
    await user.click(screen.getByRole("button", { name: "Edit progression" }));
    expect(
      within(screen.getByRole("list", { name: "Progression chord order" })).getByText(
        "Saved voicing",
      ),
    ).toBeInTheDocument();
  });

  it("views saved shapes in order without changing a draft or the saved record", async () => {
    const user = userEvent.setup();
    const state = cloneState();
    const snapshot = structuredClone(state.settings);
    snapshot.tuning = {
      ...snapshot.tuning,
      id: "custom",
      label: "Custom low D",
      strings: [
        {
          pitchClass: 2,
          octave: 2,
          spelling: { letter: "D", accidental: "natural", octave: 2 },
        },
        ...snapshot.tuning.strings.slice(1),
      ],
    };
    const first = createProgressionChord(0, "maj", "saved-first");
    const second = createProgressionChord(7, "maj", "saved-second");
    const third = createProgressionChord(9, "min", "saved-third");
    const generated = generateChordVoicings(first.chord, {
      ...snapshot,
      maxFret: 24,
    });
    expect(generated.ok).toBe(true);
    if (!generated.ok || generated.value[0] === undefined) {
      throw new Error("Expected a C major voicing fixture");
    }
    state.progressions = [
      {
        id: "saved-progression",
        name: "Saved shapes",
        chords: [
          { ...first, selectedVoicingId: generated.value[0].id },
          second,
          { ...third, selectedVoicingId: "unavailable-shape" },
        ],
        settingsSnapshot: snapshot,
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    state.settings.capoFret = 2;
    window.localStorage.setItem("fretarium:state", JSON.stringify(state));
    renderWorkbench();
    await waitForHydration();
    await user.click(screen.getByRole("button", { name: "Add chord" }));
    await user.clear(screen.getByLabelText("Progression name"));
    await user.type(screen.getByLabelText("Progression name"), "Working draft");
    const before = window.localStorage.getItem("fretarium:state");

    await user.click(screen.getByRole("button", { name: "View progression" }));
    const savedChords = screen.getByRole("list", { name: "Saved progression chords" });
    const cards = Array.from(savedChords.children);
    expect(
      cards.map((card) => within(card as HTMLElement).getByRole("heading").textContent),
    ).toEqual(["1. C Major", "2. G Major", "3. A Minor"]);
    expect(screen.getByText(/saved tuning or capo differs/i)).toBeInTheDocument();
    expect(screen.getByText(/Custom low D/)).toHaveTextContent("D2");
    expect(
      within(cards[1] as HTMLElement).getByText("No voicing selected"),
    ).toBeInTheDocument();
    await within(cards[0] as HTMLElement).findByRole("img", {
      name: /Saved chord 1: C Major/,
    });
    const firstCard = within(cards[0] as HTMLElement);
    expect(firstCard.getByText("Base fret")).not.toBeVisible();
    await user.click(firstCard.getByText("Voicing details"));
    expect(firstCard.getByText("Base fret")).toBeVisible();
    expect(firstCard.getByText("String actions, low to high")).toBeVisible();
    await user.click(firstCard.getByText("String actions, low to high"));
    expect(firstCard.getByText("String 1", { exact: true })).toBeVisible();
    expect(
      await within(cards[2] as HTMLElement).findByText(/cannot be resolved/),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("fretarium:state")).toBe(before);
    expect(screen.getByLabelText("Progression name")).toHaveValue("Working draft");

    await user.click(screen.getByRole("button", { name: "Edit progression" }));
    expect(screen.getByText(/replace your unsaved working progression/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Keep working" }));
    expect(screen.getByRole("button", { name: "Edit progression" })).toHaveFocus();
    expect(screen.getByLabelText("Progression name")).toHaveValue("Working draft");
    await user.click(screen.getByRole("button", { name: "Edit progression" }));
    await user.click(screen.getByRole("button", { name: "Discard changes and edit" }));
    expect(screen.getByLabelText("Progression name")).toHaveValue("Saved shapes");
    expect(screen.getByLabelText("Root")).toHaveFocus();
    expect(
      screen.getByRole("list", { name: "Progression chord order" }).children,
    ).toHaveLength(3);
    expect(window.localStorage.getItem("fretarium:state")).toBe(before);
  }, 15_000);

  it("shows all 256 saved chords without requiring voicing selections", async () => {
    const user = userEvent.setup();
    const state = cloneState();
    state.progressions = [
      {
        id: "long-progression",
        name: "Long progression",
        chords: Array.from({ length: 256 }, (_, index) =>
          createProgressionChord(0, "maj", `long-${index}`),
        ),
        settingsSnapshot: structuredClone(state.settings),
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ];
    window.localStorage.setItem("fretarium:state", JSON.stringify(state));
    renderWorkbench();
    await waitForHydration();
    await user.click(screen.getByRole("button", { name: "View progression" }));
    const chords = screen.getByRole("list", { name: "Saved progression chords" });
    expect(chords.children).toHaveLength(256);
    expect(
      within(chords).getByRole("heading", { name: "256. C Major" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close progression view" }));
    expect(
      screen.queryByRole("list", { name: "Saved progression chords" }),
    ).not.toBeInTheDocument();
  });

  it("preserves an unsaved draft name when the active saved progression is renamed", async () => {
    const user = userEvent.setup();
    renderWorkbench();
    await waitForHydration();
    await user.click(screen.getByRole("button", { name: "Add chord" }));
    const name = screen.getByLabelText("Progression name");
    await user.clear(name);
    await user.type(name, "Saved name");
    await user.click(screen.getByRole("button", { name: "Save progression" }));

    await user.click(screen.getByRole("button", { name: "View progression" }));
    await user.click(screen.getByRole("button", { name: "Rename progression" }));
    let savedName = screen.getByLabelText("Saved progression name");
    await user.clear(savedName);
    await user.type(savedName, "Renamed saved progression");
    await user.click(screen.getByRole("button", { name: "Save name" }));
    expect(name).toHaveValue("Renamed saved progression");

    await user.clear(name);
    await user.type(name, "Unsaved draft");
    await user.click(screen.getByRole("button", { name: "Rename progression" }));
    savedName = screen.getByLabelText("Saved progression name");
    await user.clear(savedName);
    await user.type(savedName, "Latest saved name");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    expect(name).toHaveValue("Unsaved draft");
    expect(
      screen.getByRole("heading", { name: "Latest saved name" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit progression" }));
    expect(screen.getByText(/replace your unsaved working progression/)).toBeVisible();
  });

  it.each(["constructor", "toString", "__proto__"])(
    "shows a pending state for the valid chord ID %s",
    async (chordId) => {
      const state = cloneState();
      const chord = createProgressionChord(0, "maj", chordId);
      const generated = generateChordVoicings(chord.chord, {
        ...state.settings,
        maxFret: 24,
      });
      if (!generated.ok || generated.value[0] === undefined) {
        throw new Error("Expected a C major voicing fixture");
      }
      render(
        <SavedProgressionView
          settings={state.settings}
          progression={{
            id: "prototype-test",
            name: "Prototype test",
            chords: [{ ...chord, selectedVoicingId: generated.value[0].id }],
            settingsSnapshot: state.settings,
            updatedAt: "2026-01-01T00:00:00.000Z",
          }}
        />,
      );

      expect(screen.getByText("Resolving saved voicing…")).toBeInTheDocument();
      expect(
        await screen.findByRole("img", { name: /Saved chord 1: C Major/ }),
      ).toBeInTheDocument();
    },
  );

  it("renames, reorders, replaces, removes, and confirms deletion inline", async () => {
    const user = userEvent.setup();
    renderWorkbench();
    await waitForHydration();

    await user.click(screen.getByRole("button", { name: "Add chord" }));
    await user.selectOptions(screen.getByLabelText("Root"), "2");
    await user.selectOptions(screen.getByLabelText("Quality"), "min");
    await user.click(screen.getByRole("button", { name: "Add chord" }));
    const ordered = screen.getByRole("list", {
      name: "Progression chord order",
    });
    expect(within(ordered).getAllByRole("listitem")).toHaveLength(2);
    await user.click(
      screen.getByRole("button", { name: "Move chord earlier: D Minor" }),
    );
    expect(within(ordered).getAllByRole("listitem")[0]).toHaveTextContent("D Minor");

    await user.selectOptions(screen.getByLabelText("Root"), "4");
    await user.selectOptions(screen.getByLabelText("Quality"), "7");
    await user.click(screen.getByRole("button", { name: "Replace selected chord" }));
    expect(within(ordered).getByText("E Dominant seventh")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Remove chord: E Dominant seventh" }),
    );
    expect(within(ordered).getAllByRole("listitem")).toHaveLength(1);

    await user.clear(screen.getByLabelText("Progression name"));
    await user.type(screen.getByLabelText("Progression name"), "First take");
    await user.click(screen.getByRole("button", { name: "Save progression" }));
    await user.click(screen.getByRole("button", { name: "New progression" }));
    await user.click(screen.getByRole("button", { name: "Add chord" }));
    await user.clear(screen.getByLabelText("Progression name"));
    await user.type(screen.getByLabelText("Progression name"), "Second take");
    await user.click(screen.getByRole("button", { name: "Save progression" }));

    const saved = screen.getByRole("list", {
      name: "Saved progression order",
    });
    expect(within(saved).getAllByRole("listitem")).toHaveLength(2);
    const firstRow = within(saved)
      .getByRole("heading", { name: "First take" })
      .closest("li");
    expect(firstRow).not.toBeNull();
    await user.click(
      within(firstRow as HTMLLIElement).getByRole("button", {
        name: "Rename progression",
      }),
    );
    const renameInput = within(firstRow as HTMLLIElement).getByLabelText(
      "Saved progression name",
    );
    await user.clear(renameInput);
    await user.type(renameInput, "Final take");
    await user.click(
      within(firstRow as HTMLLIElement).getByRole("button", {
        name: "Save name",
      }),
    );
    expect(
      within(saved).getByRole("heading", { name: "Final take" }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Move saved progression later: Final take",
      }),
    );
    const reorderedRows = within(saved).getAllByRole("listitem");
    expect(reorderedRows[0]).toHaveTextContent("Second take");
    expect(reorderedRows[1]).toHaveTextContent("Final take");

    await user.click(
      screen.getByRole("button", {
        name: "Delete progression: Second take",
      }),
    );
    expect(screen.getByText("Delete “Second take” from this browser?")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() =>
      expect(
        within(saved).queryByRole("heading", { name: "Second take" }),
      ).not.toBeInTheDocument(),
    );
  }, 15_000);

  it("switches progression spelling without replacing chord data", async () => {
    const user = userEvent.setup();
    renderWorkbench();
    await waitForHydration();

    const sharp = screen.getByRole("radio", { name: "Sharps" });
    const flats = screen.getByRole("radio", { name: "Flats" });
    const root = screen.getByLabelText("Root");
    expect(sharp).toBeChecked();
    expect(within(root).getByRole("option", { name: "C♯" })).toBeInTheDocument();

    await user.selectOptions(root, "1");
    await user.click(screen.getByRole("button", { name: "Add chord" }));
    await user.click(
      screen.getAllByRole("button", { name: "Select this voicing" })[0]!,
    );
    await user.selectOptions(root, "3");
    await user.click(screen.getByRole("button", { name: "Add chord" }));
    await user.click(
      screen.getAllByRole("button", { name: "Select this voicing" })[0]!,
    );
    await user.clear(screen.getByLabelText("Progression name"));
    await user.type(screen.getByLabelText("Progression name"), "Chromatic");
    await user.click(screen.getByRole("button", { name: "Save progression" }));

    const original = await waitFor(() => {
      const raw = window.localStorage.getItem("fretarium:state");
      expect(raw).not.toBeNull();
      const state = JSON.parse(raw ?? "{}") as {
        progressions: Array<{
          chords: Array<{
            chord: { root: number; quality: string };
            selectedVoicingId?: string;
          }>;
        }>;
      };
      const chords = state.progressions[0]?.chords;
      expect(chords?.map((chord) => chord.chord.root)).toEqual([1, 3]);
      expect(chords?.every((chord) => chord.selectedVoicingId !== undefined)).toBe(
        true,
      );
      return chords;
    });

    flats.focus();
    await user.keyboard(" ");

    const ordered = screen.getByRole("list", { name: "Progression chord order" });
    const saved = screen.getByRole("list", { name: "Saved progression order" });
    expect(flats).toBeChecked();
    expect(within(root).getByRole("option", { name: "D♭" })).toBeInTheDocument();
    expect(within(ordered).getAllByRole("listitem")[0]).toHaveTextContent("D♭ Major");
    expect(within(ordered).getAllByRole("listitem")[1]).toHaveTextContent("E♭ Major");
    expect(within(ordered).getAllByText("Saved voicing")).toHaveLength(2);
    expect(within(saved).getByText("D♭ Major · E♭ Major")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Selected voicing" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await waitFor(() => {
      const raw = window.localStorage.getItem("fretarium:state");
      const state = JSON.parse(raw ?? "{}") as {
        settings: { accidentalPreference: string };
        progressions: Array<{
          chords: Array<{
            chord: { root: number; quality: string };
            selectedVoicingId?: string;
          }>;
        }>;
      };
      expect(state.settings.accidentalPreference).toBe("flat");
      expect(state.progressions[0]?.chords).toEqual(original);
    });
  });

  it("fills all three templates from the selected key and labels their roles", async () => {
    const user = userEvent.setup();
    renderWorkbench();
    await waitForHydration();

    const templateSelect = screen.getByLabelText("Template");
    await user.selectOptions(templateSelect, "I-V-vi-IV");
    await user.click(screen.getByRole("button", { name: "Use template" }));
    let ordered = screen.getByRole("list", { name: "Progression chord order" });
    expect(within(ordered).getAllByRole("listitem")).toHaveLength(4);
    expect(within(ordered).getByText("Roman numeral: vi")).toBeInTheDocument();

    await user.selectOptions(templateSelect, "ii-V-I");
    await user.click(screen.getByRole("button", { name: "Use template" }));
    ordered = screen.getByRole("list", { name: "Progression chord order" });
    expect(within(ordered).getAllByRole("listitem")).toHaveLength(3);

    await user.selectOptions(templateSelect, "12-bar-blues");
    await user.click(screen.getByRole("button", { name: "Use template" }));
    ordered = screen.getByRole("list", { name: "Progression chord order" });
    expect(within(ordered).getAllByRole("listitem")).toHaveLength(12);
    expect(within(ordered).getAllByText("C Dominant seventh")).toHaveLength(7);
    expect(within(ordered).getAllByText("Roman numeral: I7")).toHaveLength(7);
  });
});

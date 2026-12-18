import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { KeyExplorerView } from "@/components/key-explorer/KeyExplorer";
import {
  formatDiatonicChordName,
  formatKeyName,
  formatKeySignature,
  formatNoteName,
} from "@/lib/key-explorer";
import { KEY_STRINGS } from "@/lib/strings/keys";
import {
  getCircleOfFifths,
  type AccidentalPreference,
  type CircleEntry,
  type KeyMode,
  type TheoryResult,
} from "@/lib/theory";

function successValue<T>(result: TheoryResult<T>): T {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.errors));
  }
  return result.value;
}

function ringKey(entry: CircleEntry, mode: KeyMode) {
  const key = mode === "major" ? entry.major : entry.minor;
  const ring = screen.getByRole("radiogroup", { name: KEY_STRINGS.ring.label });
  return within(ring).getByRole("radio", {
    name: KEY_STRINGS.ring.keyLabel(
      formatNoteName(key.tonicSpelling),
      mode,
      formatNoteName(key.relativeSpelling),
    ),
  });
}

function StatefulKeyExplorer() {
  const [preference, setPreference] = useState<AccidentalPreference>("sharp");
  return (
    <KeyExplorerView
      accidentalPreference={preference}
      onAccidentalPreferenceChange={setPreference}
    />
  );
}

describe("KeyExplorer", () => {
  for (const preference of [
    "sharp",
    "flat",
  ] as const satisfies readonly AccidentalPreference[]) {
    it(`renders and selects every major and relative minor key with ${preference} preference`, () => {
      const circle = successValue(getCircleOfFifths(preference));
      render(
        <KeyExplorerView
          accidentalPreference={preference}
          onAccidentalPreferenceChange={() => undefined}
        />,
      );
      const ring = screen.getByRole("radiogroup", {
        name: KEY_STRINGS.ring.label,
      });

      expect(within(ring).getAllByRole("radio")).toHaveLength(24);

      for (const entry of circle) {
        for (const mode of ["major", "minor"] as const) {
          const key = mode === "major" ? entry.major : entry.minor;
          const radio = ringKey(entry, mode);
          fireEvent.click(radio);

          expect(radio).toHaveAttribute("aria-checked", "true");
          expect(
            within(ring)
              .getAllByRole("radio")
              .filter((candidate) => candidate.hasAttribute("data-selected")),
          ).toEqual([radio]);
          expect(
            within(ring)
              .getAllByRole("radio")
              .filter((candidate) => candidate.getAttribute("tabindex") === "0"),
          ).toEqual([radio]);
          expect(
            within(radio).getByText(formatNoteName(key.tonicSpelling)),
          ).toBeVisible();
          expect(within(radio).getByText(mode === "major" ? "M" : "m")).toBeVisible();
          expect(
            within(radio).getByText(
              `${
                mode === "major"
                  ? KEY_STRINGS.selection.relativeMinor.slice(0, 3)
                  : KEY_STRINGS.selection.relativeMajor.slice(0, 3)
              } ${formatNoteName(key.relativeSpelling)}`,
            ),
          ).toBeVisible();
          expect(
            screen.getByRole("heading", { level: 2, name: formatKeyName(key) }),
          ).toBeInTheDocument();
          expect(screen.getByText(formatKeySignature(key.signature))).toBeVisible();

          const table = screen.getByRole("table", {
            name: KEY_STRINGS.table.caption(
              formatNoteName(key.tonicSpelling),
              key.mode,
            ),
          });
          const rows = within(table).getAllByRole("row").slice(1);
          expect(rows).toHaveLength(7);
          key.diatonicChords.forEach((chord, index) => {
            const row = rows[index];
            expect(row).toBeDefined();
            if (!row) {
              throw new Error(`Missing row ${index + 1}.`);
            }
            expect(row).toHaveTextContent(chord.romanNumeral);
            expect(row).toHaveTextContent(formatDiatonicChordName(chord));
          });
        }
      }
    }, 15_000);
  }

  it("moves through the ring by keyboard and exposes the inner relative-minor ring", async () => {
    render(
      <KeyExplorerView
        accidentalPreference="sharp"
        onAccidentalPreferenceChange={() => undefined}
      />,
    );

    const cMajor = screen.getByRole("radio", {
      name: "C major; relative minor A",
    });
    cMajor.focus();
    fireEvent.keyDown(cMajor, { key: "ArrowRight" });

    const gMajor = screen.getByRole("radio", {
      name: "G major; relative minor E",
    });
    expect(gMajor).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(gMajor).toHaveFocus());

    fireEvent.keyDown(gMajor, { key: "ArrowDown" });
    const eMinor = screen.getByRole("radio", {
      name: "E minor; relative major G",
    });
    expect(eMinor).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(eMinor).toHaveFocus());

    fireEvent.keyDown(eMinor, { key: "ArrowLeft" });
    const aMinor = screen.getByRole("radio", {
      name: "A minor; relative major C",
    });
    expect(aMinor).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(aMinor).toHaveFocus());

    fireEvent.keyDown(aMinor, { key: "ArrowUp" });
    expect(cMajor).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(cMajor).toHaveFocus());
  });

  it("switches to the relative key and preserves required signature spelling", () => {
    render(
      <KeyExplorerView
        accidentalPreference="sharp"
        onAccidentalPreferenceChange={() => undefined}
      />,
    );

    fireEvent.click(
      screen.getByRole("radio", {
        name: "C# major; relative minor A#",
      }),
    );
    expect(screen.getByRole("heading", { level: 2, name: "C# major" })).toBeVisible();
    expect(screen.getByText("7 sharps")).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Diatonic triads in C# major" }),
    ).toHaveTextContent("E#m");
    expect(
      screen.getByRole("table", { name: "Diatonic triads in C# major" }),
    ).toHaveTextContent("B#dim");

    fireEvent.click(screen.getByRole("button", { name: "Relative minor A# minor" }));
    expect(screen.getByRole("heading", { level: 2, name: "A# minor" })).toBeVisible();
  });

  it("uses flat enharmonics for movable spellings but not fixed key spellings", () => {
    render(
      <KeyExplorerView
        accidentalPreference="flat"
        onAccidentalPreferenceChange={() => undefined}
      />,
    );

    fireEvent.click(
      screen.getByRole("radio", {
        name: "Db major; relative minor Bb",
      }),
    );
    expect(screen.getByRole("heading", { level: 2, name: "Db major" })).toBeVisible();
    expect(screen.getByText("5 flats")).toBeVisible();

    fireEvent.click(
      screen.getByRole("radio", {
        name: "Ab major; relative minor F",
      }),
    );
    expect(screen.getByRole("heading", { level: 2, name: "Ab major" })).toBeVisible();
    expect(screen.getByText("4 flats")).toBeVisible();
  });

  it("changes spelling in place without changing pitch, mode, or destination", () => {
    render(<StatefulKeyExplorer />);

    fireEvent.click(
      screen.getByRole("radio", {
        name: "C# major; relative minor A#",
      }),
    );
    const sharpControl = screen.getByRole("radio", { name: "Sharps (♯)" });
    const flatControl = screen.getByRole("radio", { name: "Flats (♭)" });
    expect(sharpControl).toBeChecked();

    fireEvent.click(flatControl);

    const dbMajor = screen.getByRole("radio", {
      name: "Db major; relative minor Bb",
    });
    expect(flatControl).toBeChecked();
    expect(dbMajor).toHaveAttribute("aria-checked", "true");
    expect(dbMajor).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("heading", { level: 2, name: "Db major" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Relative minor Bb minor" }),
    ).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Diatonic triads in Db major" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /Open Db major scale/u })).toHaveAttribute(
      "href",
      expect.stringContaining("root=Db"),
    );
    expect(
      screen.getByRole("link", {
        name: /Open Db major with the I–V–vi–IV progression template/u,
      }),
    ).toHaveAttribute("href", expect.stringContaining("key=Db"));

    fireEvent.click(sharpControl);

    expect(
      screen.getByRole("radio", {
        name: "C# major; relative minor A#",
      }),
    ).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("heading", { level: 2, name: "C# major" })).toBeVisible();
  });
});

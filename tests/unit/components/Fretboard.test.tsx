import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Fretboard } from "@/components/fretboard/Fretboard";
import type { FretboardNote, Tuning } from "@/lib/theory";

const tuning: Tuning = {
  id: "test-four-string",
  label: "Four strings",
  strings: [
    {
      pitchClass: 4,
      octave: 2,
      spelling: { letter: "E", accidental: "natural", octave: 2 },
    },
    {
      pitchClass: 9,
      octave: 2,
      spelling: { letter: "A", accidental: "natural", octave: 2 },
    },
    {
      pitchClass: 2,
      octave: 3,
      spelling: { letter: "D", accidental: "natural", octave: 3 },
    },
    {
      pitchClass: 7,
      octave: 3,
      spelling: { letter: "G", accidental: "natural", octave: 3 },
    },
  ],
};

const note: FretboardNote = {
  stringIndex: 0,
  fret: 5,
  pitchClass: 9,
  spelling: { letter: "A", accidental: "natural", octave: 2 },
  interval: 0,
  scaleDegree: 1,
  isRoot: true,
};

describe("Fretboard", () => {
  it("renders every supplied string and a structured note equivalent", () => {
    const { container } = render(
      <Fretboard
        tuning={tuning}
        capoFret={0}
        startFret={5}
        endFret={8}
        handedness="right"
        notes={[note]}
        chordActions={[
          { kind: "muted" },
          { kind: "note", physicalFret: 7, finger: 2 },
          { kind: "note", physicalFret: 7, finger: 3 },
          { kind: "muted" },
        ]}
        labelMode="note"
        rootPitchClass={9}
        ariaLabel="A minor position one"
        id="four-string"
      />,
    );

    expect(container.querySelectorAll(".fretboard-string")).toHaveLength(4);
    expect(screen.getByText("String 1, fret 5, A, root.")).toBeInTheDocument();
    expect(screen.getAllByText(/String 4 is muted/u)).toHaveLength(1);
    expect(screen.getByRole("img", { name: /A minor position one/u })).toHaveAttribute(
      "aria-labelledby",
      "four-string-title four-string-description",
    );
  });

  it("mirrors string display only and leaves note data unchanged", () => {
    const { container, rerender } = render(
      <Fretboard
        tuning={tuning}
        capoFret={0}
        startFret={5}
        endFret={8}
        handedness="right"
        notes={[note]}
        labelMode="degree"
        rootPitchClass={9}
        ariaLabel="Position"
        id="handedness"
      />,
    );
    const rightY = container
      .querySelector('[data-string-index="0"] circle')
      ?.getAttribute("cy");

    rerender(
      <Fretboard
        tuning={tuning}
        capoFret={0}
        startFret={5}
        endFret={8}
        handedness="left"
        notes={[note]}
        labelMode="degree"
        rootPitchClass={9}
        ariaLabel="Position"
        id="handedness"
      />,
    );
    const leftY = container
      .querySelector('[data-string-index="0"] circle')
      ?.getAttribute("cy");

    expect(leftY).not.toBe(rightY);
    expect(screen.getByText("String 1, fret 5, A, root.")).toBeInTheDocument();
  });

  it.each([
    ["selected", "◆", 9],
    ["correct", "✓", 9],
    ["incorrect", "×", 9],
    ["root", undefined, -1],
  ] as const)(
    "exposes the %s marker and consistent action copy",
    (state, symbol, rootPitchClass) => {
      const select = vi.fn();
      const nonMetadataRoot = { ...note, isRoot: false };
      const { container } = render(
        <Fretboard
          tuning={tuning}
          capoFret={0}
          startFret={5}
          endFret={8}
          handedness="right"
          notes={[nonMetadataRoot]}
          labelMode="note"
          rootPitchClass={rootPitchClass}
          ariaLabel="Interactive note"
          id={`interactive-${state}`}
          states={[{ stringIndex: 0, fret: 5, state }]}
          onNoteSelect={select}
        />,
      );
      const stateCopy = state === "root" ? "root" : `root, ${state}`;
      const target = screen.getByRole("button", {
        name: `A on string 1, fret 5, ${stateCopy}`,
      });

      expect(target).toHaveAttribute("aria-pressed", String(state === "selected"));
      expect(
        container.querySelector(`.is-${state === "root" ? "root" : state}`),
      ).toBeInTheDocument();
      const stateSymbol = target.querySelector(".fretboard-state-symbol");
      if (symbol === undefined) {
        expect(stateSymbol).not.toBeInTheDocument();
      } else {
        expect(stateSymbol).toHaveTextContent(symbol);
        expect(stateSymbol).toHaveAttribute("aria-hidden", "true");
      }

      fireEvent.click(target);
      fireEvent.keyDown(target, { key: "Enter" });
      expect(select).toHaveBeenCalledTimes(2);
      expect(select).toHaveBeenCalledWith(nonMetadataRoot);
      expect(
        screen.getByText(`String 1, fret 5, A, ${stateCopy}.`),
      ).toBeInTheDocument();
    },
  );

  it("tracks keyboard focus on interactive SVG notes", () => {
    render(
      <Fretboard
        tuning={tuning}
        capoFret={0}
        startFret={5}
        endFret={8}
        handedness="right"
        notes={[note]}
        labelMode="note"
        rootPitchClass={9}
        ariaLabel="Interactive note focus"
        id="interactive-focus"
        onNoteSelect={vi.fn()}
      />,
    );
    const target = screen.getByRole("button", {
      name: "A on string 1, fret 5, root",
    });

    fireEvent.focus(target);
    expect(target).toHaveAttribute("data-focused", "true");

    fireEvent.blur(target);
    expect(target).not.toHaveAttribute("data-focused");
  });
});

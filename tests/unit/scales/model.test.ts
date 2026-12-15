import { describe, expect, it } from "vitest";

import { buildScaleViewModel, notesWithRootHighlight } from "@/lib/scales-view/model";
import { SCALE_VIEW_DEFAULTS, type ScaleViewState } from "@/lib/scales-view/query";
import { DEFAULT_SETTINGS } from "@/lib/state/defaults";
import { DADGAD_TUNING, SCALE_DEFINITIONS } from "@/lib/theory";

describe("scale explorer view model", () => {
  it("keeps the approved A minor pentatonic position 1 at frets 5–8", () => {
    const model = buildScaleViewModel(SCALE_VIEW_DEFAULTS, DEFAULT_SETTINGS);
    expect(model.ok).toBe(true);
    if (!model.ok) {
      throw new Error(model.reason);
    }

    expect(model.range).toMatchObject({
      startFret: 5,
      endFret: 8,
      requestedStartFret: 5,
      requestedEndFret: 8,
      anchorFret: 5,
      clipped: false,
    });
    expect(new Set(model.notes.map((note) => note.pitchClass))).toEqual(
      new Set([9, 0, 2, 4, 7]),
    );
    expect(model.notes.every((note) => note.fret >= 5 && note.fret <= 8)).toBe(true);
    expect(
      model.notes.some(
        (note) =>
          note.stringIndex === 0 &&
          note.fret === 5 &&
          note.pitchClass === 9 &&
          note.isRoot,
      ),
    ).toBe(true);
  });

  it("keeps the A major position-1 anchor independent from its 4–7 range", () => {
    const model = buildScaleViewModel(
      {
        ...SCALE_VIEW_DEFAULTS,
        scaleId: "major-pentatonic",
        rootPitchClass: 9,
      },
      DEFAULT_SETTINGS,
    );
    expect(model.ok).toBe(true);
    if (!model.ok) {
      throw new Error(model.reason);
    }

    expect(model.range).toMatchObject({
      startFret: 4,
      endFret: 7,
      requestedStartFret: 4,
      requestedEndFret: 7,
      anchorFret: 5,
      clipped: false,
    });
    expect(model.notes).toHaveLength(12);
    expect(
      Array.from(
        { length: 6 },
        (_, stringIndex) =>
          model.notes.filter((note) => note.stringIndex === stringIndex).length,
      ),
    ).toEqual([2, 2, 2, 2, 2, 2]);
    expect(
      model.positions.map((position) => [position.startFret, position.endFret]),
    ).toEqual([
      [4, 7],
      [6, 10],
      [9, 12],
      [11, 14],
      [14, 17],
    ]);
  });

  it("builds D major 3NPS position 7 from the lower wrapped octave", () => {
    const model = buildScaleViewModel(
      {
        ...SCALE_VIEW_DEFAULTS,
        scaleId: "major",
        rootPitchClass: 2,
        positionSystem: "3nps",
        position: 7,
      },
      DEFAULT_SETTINGS,
    );
    expect(model.ok).toBe(true);
    if (!model.ok) {
      throw new Error(model.reason);
    }

    expect(model.range).toMatchObject({
      startFret: 9,
      endFret: 14,
      anchorFret: 9,
    });
    expect(model.selectedPosition?.system).toBe("3nps");
    expect(model.notes).toHaveLength(18);
  });

  it("exposes the mode parent while keeping Dorian tonic labels distinct", () => {
    const model = buildScaleViewModel(
      {
        ...SCALE_VIEW_DEFAULTS,
        scaleId: "dorian",
        rootPitchClass: 9,
        positionSystem: "3nps",
        position: 1,
      },
      DEFAULT_SETTINGS,
    );
    expect(model.ok).toBe(true);
    if (!model.ok) {
      throw new Error(model.reason);
    }

    expect(model.selectedPosition?.modalContext).toEqual({
      modeDegree: 2,
      parentMajorRoot: 7,
      parentPositionNumber: 2,
    });
    expect(model.scalePitchClasses[0]).toBe(9);
  });

  it("exposes the same position count as every authored scale definition", () => {
    for (const definition of SCALE_DEFINITIONS) {
      const view: ScaleViewState = {
        ...SCALE_VIEW_DEFAULTS,
        scaleId: definition.id,
        positionSystem: definition.positionSystem,
        position: definition.positionSystem === "caged" ? "C" : 1,
      };
      const model = buildScaleViewModel(view, DEFAULT_SETTINGS);
      expect(model.ok).toBe(true);
      if (!model.ok) {
        continue;
      }
      expect(model.positions).toHaveLength(
        definition.positionSystem === "five-box" ||
          definition.positionSystem === "caged"
          ? 5
          : definition.intervals.length,
      );
    }
  });

  it("adds chromatic outside notes only when requested", () => {
    const base = buildScaleViewModel(SCALE_VIEW_DEFAULTS, DEFAULT_SETTINGS);
    const expanded = buildScaleViewModel(
      { ...SCALE_VIEW_DEFAULTS, showNonScale: true },
      DEFAULT_SETTINGS,
    );
    expect(base.ok && expanded.ok).toBe(true);
    if (!base.ok || !expanded.ok) {
      throw new Error("Expected scale positions");
    }

    expect(expanded.notes.length).toBe(24);
    expect(expanded.notes.length).toBeGreaterThan(base.notes.length);
    expect(expanded.notes.some((note) => note.outsideScale)).toBe(true);
    expect(
      expanded.notes
        .filter((note) => note.outsideScale)
        .every((note) => note.scaleDegree === 0),
    ).toBe(true);
  });

  it("can remove visual root state without changing pitch data", () => {
    const model = buildScaleViewModel(SCALE_VIEW_DEFAULTS, DEFAULT_SETTINGS);
    expect(model.ok).toBe(true);
    if (!model.ok) {
      throw new Error(model.reason);
    }
    const notes = notesWithRootHighlight(model.notes, false);

    expect(notes.map((note) => [note.stringIndex, note.fret])).toEqual(
      model.notes.map((note) => [note.stringIndex, note.fret]),
    );
    expect(notes.every((note) => !note.isRoot)).toBe(true);
  });

  it("recalculates ranges from tuning, capo, and spelling settings", () => {
    const model = buildScaleViewModel(SCALE_VIEW_DEFAULTS, {
      ...DEFAULT_SETTINGS,
      tuning: DADGAD_TUNING,
      capoFret: 6,
      accidentalPreference: "flat",
      handedness: "left",
    });
    expect(model.ok).toBe(true);
    if (!model.ok) {
      throw new Error(model.reason);
    }

    expect(model.range).toMatchObject({
      startFret: 7,
      endFret: 10,
      requestedStartFret: 7,
      anchorFret: 7,
    });
    expect(model.notes.every((note) => note.spelling.accidental !== "sharp")).toBe(
      true,
    );
    expect(model.notes.every((note) => note.fret >= 6)).toBe(true);
  });

  it("reports a visible clipped range without drawing past fret 24", () => {
    const view: ScaleViewState = {
      ...SCALE_VIEW_DEFAULTS,
      position: 3,
    };
    const model = buildScaleViewModel(view, {
      ...DEFAULT_SETTINGS,
      capoFret: 8,
    });
    expect(model.ok).toBe(true);
    if (!model.ok) {
      throw new Error(model.reason);
    }
    expect(model.range).toMatchObject({
      startFret: 21,
      endFret: 24,
      requestedStartFret: 21,
      requestedEndFret: 25,
      clipped: true,
    });
    expect(model.positions).toHaveLength(4);
    expect(model.notes.every((note) => note.fret <= 24)).toBe(true);
  });

  it("retains available positions when the selected box is outside the neck", () => {
    const model = buildScaleViewModel(
      { ...SCALE_VIEW_DEFAULTS, position: 5 },
      { ...DEFAULT_SETTINGS, capoFret: 8 },
    );

    expect(model.ok).toBe(false);
    if (model.ok) {
      throw new Error("Expected position 5 to be unavailable");
    }
    expect(model.reason).toBe("position-unavailable");
    expect(model.positions.map((position) => position.number)).toEqual([1, 2, 3, 4]);
  });
});

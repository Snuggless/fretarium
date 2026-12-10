import { describe, expect, it } from "vitest";

import {
  DADGAD_TUNING,
  DROP_D_TUNING,
  SCALE_DEFINITIONS,
  STANDARD_TUNING,
  generateScalePositions,
  generateWholeNeckNotes,
  getScaleDefinition,
  getScaleNotes,
  getScalePosition,
  getScaleSpellings,
  type FretboardContext,
  type TheoryResult,
} from "@/lib/theory";

const CONTEXT: FretboardContext = {
  tuning: STANDARD_TUNING,
  capoFret: 0,
  handedness: "right",
  maxFret: 24,
  accidentalPreference: "sharp",
};

function successValue<T>(result: TheoryResult<T>): T {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.errors));
  }
  return result.value;
}

describe("authored scale catalog", () => {
  it("contains all seventeen v1 scale definitions", () => {
    expect(SCALE_DEFINITIONS.map((scale) => scale.id)).toEqual([
      "major",
      "natural-minor",
      "harmonic-minor",
      "melodic-minor",
      "major-pentatonic",
      "minor-pentatonic",
      "major-blues",
      "minor-blues",
      "ionian",
      "dorian",
      "phrygian",
      "lydian",
      "mixolydian",
      "aeolian",
      "locrian",
      "whole-tone",
      "harmonic-major",
    ]);
  });

  it("exposes ordered authored intervals and short descriptions", () => {
    expect(successValue(getScaleDefinition("minor-pentatonic"))).toMatchObject({
      intervals: [0, 3, 5, 7, 10],
      positionSystem: "five-box",
      parentPentatonicId: "minor-pentatonic",
    });
    expect(
      successValue(getScaleDefinition("harmonic-minor")).description.length,
    ).toBeGreaterThan(20);
    expect(successValue(getScaleDefinition("whole-tone")).intervals).toEqual([
      0, 2, 4, 6, 8, 10,
    ]);
    expect(getScaleDefinition("bebop")).toMatchObject({
      ok: false,
      errors: [{ code: "unsupported-definition", field: "scale.id" }],
    });
  });

  it.each([
    ["major", [0, 2, 4, 5, 7, 9, 11]],
    ["natural-minor", [0, 2, 3, 5, 7, 8, 10]],
    ["harmonic-minor", [0, 2, 3, 5, 7, 8, 11]],
    ["melodic-minor", [0, 2, 3, 5, 7, 9, 11]],
    ["major-pentatonic", [0, 2, 4, 7, 9]],
    ["minor-pentatonic", [0, 3, 5, 7, 10]],
    ["major-blues", [0, 2, 3, 4, 7, 9]],
    ["minor-blues", [0, 3, 5, 6, 7, 10]],
    ["ionian", [0, 2, 4, 5, 7, 9, 11]],
    ["dorian", [0, 2, 3, 5, 7, 9, 10]],
    ["phrygian", [0, 1, 3, 5, 7, 8, 10]],
    ["lydian", [0, 2, 4, 6, 7, 9, 11]],
    ["mixolydian", [0, 2, 4, 5, 7, 9, 10]],
    ["aeolian", [0, 2, 3, 5, 7, 8, 10]],
    ["locrian", [0, 1, 3, 5, 6, 8, 10]],
    ["whole-tone", [0, 2, 4, 6, 8, 10]],
    ["harmonic-major", [0, 2, 4, 5, 7, 8, 11]],
  ] as const)("authors the complete %s scale formula", (id, intervals) => {
    expect(successValue(getScaleDefinition(id)).intervals).toEqual(intervals);
  });

  it("generates scale pitch classes in ascending degree order", () => {
    const minorPentatonic = successValue(getScaleDefinition("minor-pentatonic"));
    expect(getScaleNotes(minorPentatonic, 9)).toEqual([9, 0, 2, 4, 7]);
  });
});

describe("whole-neck scale projection", () => {
  it("marks pitch class, degree, interval, root, spelling, and physical fret", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const notes = successValue(generateWholeNeckNotes(scale, 9, CONTEXT));
    const lowRoot = notes.find(
      (note) => note.stringIndex === 0 && note.fret === 5 && note.pitchClass === 9,
    );

    expect(lowRoot).toMatchObject({
      interval: 0,
      scaleDegree: 1,
      isRoot: true,
      spelling: { letter: "A", accidental: "natural", octave: 2 },
    });
    expect(new Set(notes.map((note) => note.pitchClass))).toEqual(
      new Set([9, 0, 2, 4, 7]),
    );
    expect(notes.every((note) => note.fret >= 0 && note.fret <= 24)).toBe(true);
  });

  it("starts at a capo-open physical fret and never emits lower positions", () => {
    const scale = successValue(getScaleDefinition("major"));
    const notes = successValue(
      generateWholeNeckNotes(scale, 0, {
        ...CONTEXT,
        capoFret: 12,
        maxFret: 16,
      }),
    );

    expect(notes.every((note) => note.fret >= 12 && note.fret <= 16)).toBe(true);
    expect(notes.some((note) => note.fret === 12)).toBe(true);
  });

  it("uses diatonic spelling required by the selected scale", () => {
    const scale = successValue(getScaleDefinition("major"));
    const notes = successValue(generateWholeNeckNotes(scale, 1, CONTEXT));
    const spellings = new Set(
      notes
        .map((note) => note.spelling)
        .map(
          (spelling) =>
            `${spelling.letter}${
              spelling.accidental === "sharp"
                ? "#"
                : spelling.accidental === "flat"
                  ? "b"
                  : ""
            }`,
        ),
    );

    expect(spellings).toEqual(new Set(["C#", "D#", "E#", "F#", "G#", "A#", "B#"]));
  });

  it("uses supported spellings for whole-tone and double-accidental edges", () => {
    const wholeTone = successValue(getScaleDefinition("whole-tone"));
    expect(getScaleSpellings(wholeTone, 0, "sharp")).toHaveLength(6);

    const harmonicMinor = successValue(getScaleDefinition("harmonic-minor"));
    const spellings = getScaleSpellings(harmonicMinor, 10, "sharp");
    expect(spellings.every((spelling) => spelling.letter.length === 1)).toBe(true);
  });
});

describe("degree-anchored position risk gate", () => {
  it("produces the approved A minor pentatonic position 1 at frets 5-8", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const positions = successValue(generateScalePositions(scale, 9, CONTEXT));
    const first = positions[0];

    expect(first).toMatchObject({
      number: 1,
      startFret: 5,
      endFret: 8,
      anchorStringIndex: 0,
      anchorFret: 5,
      anchorDegreeIndex: 0,
      clipped: false,
    });
    expect(new Set(first?.notes.map((note) => note.pitchClass))).toEqual(
      new Set([9, 0, 2, 4, 7]),
    );
    expect(
      first?.notes.some(
        (note) =>
          note.stringIndex === 0 &&
          note.fret === 5 &&
          note.pitchClass === 9 &&
          note.isRoot,
      ),
    ).toBe(true);
    expect(positions).toHaveLength(5);
  });

  it("anchors E major pentatonic position 1 on the open low E", () => {
    const scale = successValue(getScaleDefinition("major-pentatonic"));
    const first = successValue(getScalePosition(scale, 4, 1, CONTEXT));
    expect(first.startFret).toBe(0);
    expect(first.endFret).toBe(3);
    expect(first.anchorFret).toBe(0);
  });

  it.each([
    [DROP_D_TUNING, 7],
    [DADGAD_TUNING, 7],
  ] as const)(
    "moves anchors from the alternate physical low string",
    (tuning, fret) => {
      const scale = successValue(getScaleDefinition("minor-pentatonic"));
      const first = successValue(getScalePosition(scale, 9, 1, { ...CONTEXT, tuning }));
      expect(first.anchorFret).toBe(fret);
      expect(first.startFret).toBe(fret);
    },
  );

  it("reports later anchors as physical labels at and above a capo", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const positions = successValue(
      generateScalePositions(scale, 9, {
        ...CONTEXT,
        capoFret: 6,
        maxFret: 24,
      }),
    );
    expect(positions[0]).toMatchObject({
      anchorFret: 17,
      startFret: 17,
      endFret: 20,
    });
    expect(positions.every((position) => position.startFret >= 6)).toBe(true);
  });

  it("uses five parent-pentatonic anchors for both blues scales", () => {
    for (const id of ["major-blues", "minor-blues"] as const) {
      const scale = successValue(getScaleDefinition(id));
      const positions = successValue(generateScalePositions(scale, 9, CONTEXT));
      expect(positions).toHaveLength(5);
      expect(
        positions.every((position) => position.endFret - position.startFret === 3),
      ).toBe(true);
      expect(positions.flatMap((position) => position.notes)).not.toHaveLength(0);
    }
  });

  it("uses degree-count positions and five-fret windows for six/seven-note scales", () => {
    const wholeTone = successValue(getScaleDefinition("whole-tone"));
    const harmonicMinor = successValue(getScaleDefinition("harmonic-minor"));
    const wholeTonePositions = successValue(
      generateScalePositions(wholeTone, 0, CONTEXT),
    );
    const harmonicPositions = successValue(
      generateScalePositions(harmonicMinor, 9, CONTEXT),
    );

    expect(wholeTonePositions).toHaveLength(6);
    expect(harmonicPositions).toHaveLength(7);
    expect(
      wholeTonePositions.every(
        (position) => position.endFret - position.startFret === 4,
      ),
    ).toBe(true);
    expect(
      harmonicPositions.every(
        (position) => position.endFret - position.startFret === 4,
      ),
    ).toBe(true);
  });

  it("clips at the configured neck boundary and never emits fret 25", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const positions = successValue(
      generateScalePositions(scale, 9, { ...CONTEXT, maxFret: 17 }),
    );
    const fifth = positions[4];

    expect(fifth).toMatchObject({
      anchorFret: 15,
      startFret: 15,
      endFret: 17,
      requestedEndFret: 18,
      clipped: true,
    });
    expect(
      positions.every((position) => position.notes.every((note) => note.fret <= 17)),
    ).toBe(true);
  });

  it("keeps position data unchanged for left-handed display", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const right = successValue(generateScalePositions(scale, 9, CONTEXT));
    const left = successValue(
      generateScalePositions(scale, 9, {
        ...CONTEXT,
        handedness: "left",
      }),
    );
    expect(left).toEqual(right);
  });

  it("returns no-result when the anchor lies beyond the configured neck", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    expect(
      generateScalePositions(scale, 9, {
        ...CONTEXT,
        capoFret: 18,
        maxFret: 18,
      }),
    ).toMatchObject({
      ok: false,
      errors: [{ code: "no-result", field: "scale.positions" }],
    });
  });
});

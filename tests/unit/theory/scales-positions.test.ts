import { describe, expect, it } from "vitest";

import {
  DADGAD_TUNING,
  DROP_D_TUNING,
  SCALE_DEFINITIONS,
  STANDARD_TUNING,
  TUNING_PRESETS,
  createCustomTuning,
  generateScalePositions,
  generateWholeNeckNotes,
  getScaleDefinition,
  getScaleNotes,
  getScalePositionSystems,
  getScalePosition,
  getScaleSpellings,
  type FretboardContext,
  type ScalePosition,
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

  it("offers CAGED and 3NPS, but no legacy window, for major/mode scales", () => {
    const major = successValue(getScaleDefinition("major"));
    const wholeTone = successValue(getScaleDefinition("whole-tone"));

    expect(getScalePositionSystems(major)).toEqual(["caged", "3nps"]);
    expect(getScalePositionSystems(wholeTone)).toEqual(["degree-per-position"]);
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

describe("five-box position geometry", () => {
  it.each([
    [
      "major-pentatonic",
      [
        [4, 7],
        [6, 10],
        [9, 12],
        [11, 14],
        [14, 17],
      ],
      [5, 7, 9, 12, 14],
    ],
    [
      "minor-pentatonic",
      [
        [5, 8],
        [7, 10],
        [9, 13],
        [12, 15],
        [14, 17],
      ],
      [5, 8, 10, 12, 15],
    ],
  ] as const)(
    "maps A %s anchors to the five-cycle box geometry",
    (id, ranges, anchors) => {
      const scale = successValue(getScaleDefinition(id));
      const positions = successValue(generateScalePositions(scale, 9, CONTEXT));

      expect(
        positions.map((position) => [position.startFret, position.endFret]),
      ).toEqual(ranges);
      expect(positions.map((position) => position.anchorFret)).toEqual(anchors);
      expect(positions.map((position) => position.requestedStartFret)).toEqual(
        ranges.map(([start]) => start),
      );
      expect(positions.map((position) => position.requestedEndFret)).toEqual(
        ranges.map(([, end]) => end),
      );
      expect(positions.map((position) => position.number)).toEqual([1, 2, 3, 4, 5]);
      expect(positions.every((position) => !position.clipped)).toBe(true);
      for (const position of positions) {
        expect(notesPerString(position)).toEqual([2, 2, 2, 2, 2, 2]);
      }
    },
  );

  it("retains the A major position-1 low-string anchor inside frets 4-7", () => {
    const scale = successValue(getScaleDefinition("major-pentatonic"));
    const first = successValue(getScalePosition(scale, 9, 1, CONTEXT));

    expect(first).toMatchObject({
      number: 1,
      startFret: 4,
      endFret: 7,
      requestedStartFret: 4,
      requestedEndFret: 7,
      anchorStringIndex: 0,
      anchorFret: 5,
      anchorDegreeIndex: 0,
      clipped: false,
    });
    expect(
      first.notes.some(
        (note) =>
          note.stringIndex === 0 &&
          note.fret === 5 &&
          note.pitchClass === 9 &&
          note.isRoot,
      ),
    ).toBe(true);
    expect(
      Array.from({ length: 6 }, (_, stringIndex) =>
        first.notes
          .filter((note) => note.stringIndex === stringIndex)
          .map((note) => note.fret),
      ),
    ).toEqual([
      [5, 7],
      [4, 7],
      [4, 7],
      [4, 6],
      [5, 7],
      [5, 7],
    ]);
  });

  it("provides two parent notes per string for every unclipped standard-tuning root", () => {
    for (const id of ["major-pentatonic", "minor-pentatonic"] as const) {
      const scale = successValue(getScaleDefinition(id));
      for (let root = 0; root < 12; root += 1) {
        const positions = successValue(generateScalePositions(scale, root, CONTEXT));
        expect(
          positions.filter((position) => !position.clipped),
          `${id}, root ${root}`,
        ).not.toHaveLength(0);
        for (const position of positions) {
          if (!position.clipped) {
            expect(
              notesPerString(position),
              `${id}, root ${root}, ${position.number}`,
            ).toEqual([2, 2, 2, 2, 2, 2]);
          }
        }
      }
    }
  });

  it("preserves the five-cycle A major and A minor mapping in every tuning", () => {
    for (const tuning of TUNING_PRESETS) {
      for (const id of ["major-pentatonic", "minor-pentatonic"] as const) {
        const scale = successValue(getScaleDefinition(id));
        const positions = successValue(
          generateScalePositions(scale, 9, { ...CONTEXT, tuning }),
        );
        expect(positions, `${tuning.id}, ${id}`).toHaveLength(5);
        expect(
          positions.every((position) => !position.clipped),
          `${tuning.id}, ${id}`,
        ).toBe(true);
        const firstAnchor = positions[0]?.anchorFret ?? 0;
        const offsets = id === "major-pentatonic" ? [-1, 1, 4, 6, 9] : [0, 2, 4, 7, 9];
        expect(
          positions.map((position) => position.startFret),
          `${tuning.id}, ${id}`,
        ).toEqual(offsets.map((offset) => firstAnchor + offset));
        expect(new Set(positions.map(visibleRange)).size).toBe(positions.length);
      }
    }
  });

  it.each([
    [DROP_D_TUNING, 7],
    [DADGAD_TUNING, 7],
  ] as const)(
    "moves anchors and box selection from the alternate physical low string",
    (tuning, fret) => {
      const scale = successValue(getScaleDefinition("minor-pentatonic"));
      const first = successValue(getScalePosition(scale, 9, 1, { ...CONTEXT, tuning }));
      expect(first.anchorFret).toBe(fret);
      expect(first.requestedStartFret).toBe(fret);
      expect(notesPerString(first)).toEqual([2, 2, 2, 2, 2, 2]);
    },
  );

  it("reports requested and physical clipping at the open-string boundary", () => {
    const scale = successValue(getScaleDefinition("major-pentatonic"));
    const first = successValue(getScalePosition(scale, 4, 1, CONTEXT));

    expect(first).toMatchObject({
      requestedStartFret: -1,
      requestedEndFret: 2,
      startFret: 0,
      endFret: 2,
      anchorFret: 0,
      clipped: true,
    });
    expect(first.notes.every((note) => note.fret >= 0)).toBe(true);
  });

  it("reports absolute capo frets and omits boxes with no playable intersection", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const positions = successValue(
      generateScalePositions(scale, 9, {
        ...CONTEXT,
        capoFret: 6,
        maxFret: 24,
      }),
    );

    expect(positions).toHaveLength(4);
    expect(positions.map((position) => position.number)).toEqual([1, 2, 3, 4]);
    expect(positions.map((position) => [position.startFret, position.endFret])).toEqual(
      [
        [17, 20],
        [19, 22],
        [21, 24],
        [24, 24],
      ],
    );
    expect(
      positions.map((position) => [position.anchorFret, position.startFret]),
    ).toEqual([
      [17, 17],
      [20, 19],
      [22, 21],
      [24, 24],
    ]);
    expect(new Set(positions.map(visibleRange)).size).toBe(positions.length);
    expect(positions.every((position) => position.startFret >= 6)).toBe(true);
  });

  it.each([
    ["major-blues", "major-pentatonic"],
    ["minor-blues", "minor-pentatonic"],
  ] as const)(
    "uses complete %s parent geometry and includes its blue note",
    (id, parentId) => {
      const scale = successValue(getScaleDefinition(id));
      const parent = successValue(getScaleDefinition(parentId));
      const parentPitchClasses = new Set(getScaleNotes(parent, 9));
      const positions = successValue(generateScalePositions(scale, 9, CONTEXT));

      expect(positions).toHaveLength(5);
      for (const position of positions) {
        const counts = Array.from(
          { length: 6 },
          (_, stringIndex) =>
            position.notes.filter(
              (note) =>
                note.stringIndex === stringIndex &&
                parentPitchClasses.has(note.pitchClass),
            ).length,
        );
        expect(counts).toEqual([2, 2, 2, 2, 2, 2]);
      }
      expect(
        positions.some((position) =>
          position.notes.some((note) => !parentPitchClasses.has(note.pitchClass)),
        ),
      ).toBe(true);
    },
  );

  it("clips at the configured neck boundary without duplicate visible ranges", () => {
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const positions = successValue(
      generateScalePositions(scale, 9, { ...CONTEXT, maxFret: 16 }),
    );
    const fifth = positions[4];

    expect(fifth).toMatchObject({
      anchorFret: 15,
      requestedStartFret: 14,
      requestedEndFret: 17,
      startFret: 14,
      endFret: 16,
      clipped: true,
    });
    expect(new Set(positions.map(visibleRange)).size).toBe(positions.length);
    expect(
      positions.every((position) => position.notes.every((note) => note.fret <= 16)),
    ).toBe(true);
  });

  it.each(["major-pentatonic", "minor-pentatonic"] as const)(
    "keeps %s position 1 and position 5 in distinct, non-octave-shifted shapes",
    (id) => {
      const scale = successValue(getScaleDefinition(id));
      const positions = successValue(generateScalePositions(scale, 9, CONTEXT));
      const first = positions[0];
      const fifth = positions[4];

      expect(first).toBeDefined();
      expect(fifth).toBeDefined();
      expect(fifth?.startFret).not.toBe(
        (first?.startFret ?? Number.NEGATIVE_INFINITY) + 12,
      );
      expect(new Set(positions.map(positionShape)).size).toBe(5);
    },
  );

  it("applies the authored five-cycle windows deterministically to a custom tuning", () => {
    const tuning = successValue(
      createCustomTuning(["C2", "C#2", "D2", "D#2", "E2", "F2"], "clustered"),
    );
    const scale = successValue(getScaleDefinition("minor-pentatonic"));
    const context = { ...CONTEXT, tuning };
    const first = successValue(generateScalePositions(scale, 0, context));
    const second = successValue(generateScalePositions(scale, 0, context));

    expect(second).toEqual(first);
    expect(first).toHaveLength(5);
    expect(new Set(first.map(visibleRange)).size).toBe(first.length);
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

  it("returns no-result when the first root anchor lies beyond the configured neck", () => {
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

describe("six-note degree-per-position regression", () => {
  it("uses degree-count positions and five-fret windows for whole-tone scale", () => {
    const wholeTone = successValue(getScaleDefinition("whole-tone"));
    const wholeTonePositions = successValue(
      generateScalePositions(wholeTone, 0, CONTEXT, "degree-per-position"),
    );

    expect(wholeTonePositions).toHaveLength(6);
    expect(
      wholeTonePositions.every(
        (position) => position.endFret - position.startFret === 4,
      ),
    ).toBe(true);
    expect(
      wholeTonePositions.every(
        (position) => position.startFret === position.requestedStartFret,
      ),
    ).toBe(true);
  });
});

describe("three-notes-per-string position geometry", () => {
  it("wraps D major anchors into a complete low-neck family", () => {
    const scale = successValue(getScaleDefinition("major"));
    const positions = successValue(generateScalePositions(scale, 2, CONTEXT, "3nps"));

    expect(positions.map((position) => position.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(positions.map((position) => position.anchorFret)).toEqual([
      10, 0, 2, 3, 5, 7, 9,
    ]);
    expect(positions[0]).toMatchObject({
      number: 1,
      system: "3nps",
      startFret: 10,
      endFret: 15,
    });
    expect(positions[1]).toMatchObject({
      number: 2,
      startFret: 0,
      endFret: 5,
    });
    expect(positions[6]).toMatchObject({
      number: 7,
      anchorFret: 9,
      startFret: 9,
      endFret: 14,
      clipped: false,
    });
    expect(
      positions.every(
        (position) => position.anchorFret >= 0 && position.anchorFret <= 11,
      ),
    ).toBe(true);
  });

  it("selects three scale locations per string and preserves G Ionian upper shifts", () => {
    const scale = successValue(getScaleDefinition("ionian"));
    const first = successValue(getScalePosition(scale, 7, 1, CONTEXT, "3nps"));

    expect(first.system).toBe("3nps");
    expect(first).toMatchObject({
      handPositionFret: 3,
      upperStringShiftFret: 5,
    });
    expect(notesPerString(first)).toEqual([3, 3, 3, 3, 3, 3]);
    expect(
      Array.from({ length: 6 }, (_, stringIndex) =>
        first.notes
          .filter((note) => note.stringIndex === stringIndex)
          .map((note) => note.fret),
      ),
    ).toEqual([
      [3, 5, 7],
      [3, 5, 7],
      [4, 5, 7],
      [4, 5, 7],
      [5, 7, 8],
      [5, 7, 8],
    ]);
  });

  it("shares shape locations across a mode and its parent-major position", () => {
    const dorian = successValue(getScaleDefinition("dorian"));
    const ionian = successValue(getScaleDefinition("ionian"));
    const dorianFirst = successValue(getScalePosition(dorian, 9, 1, CONTEXT, "3nps"));
    const ionianSecond = successValue(getScalePosition(ionian, 7, 2, CONTEXT, "3nps"));

    expect(
      dorianFirst.notes.map((note) => [note.stringIndex, note.fret, note.pitchClass]),
    ).toEqual(
      ionianSecond.notes.map((note) => [note.stringIndex, note.fret, note.pitchClass]),
    );
    expect(dorianFirst.modalContext).toEqual({
      modeDegree: 2,
      parentMajorRoot: 7,
      parentPositionNumber: 2,
    });
  });

  it.each([DROP_D_TUNING, DADGAD_TUNING])(
    "keeps alternate-tuning patterns deterministic and playable",
    (tuning) => {
      const scale = successValue(getScaleDefinition("major"));
      const context = { ...CONTEXT, tuning };
      const first = successValue(generateScalePositions(scale, 2, context, "3nps"));
      const second = successValue(generateScalePositions(scale, 2, context, "3nps"));

      expect(second).toEqual(first);
      expect(first).toHaveLength(7);
      expect(
        first.every((position) =>
          notesPerString(position).every((count) => count === 3),
        ),
      ).toBe(true);
    },
  );

  it("generates deterministic 3NPS candidates for custom six-string tuning", () => {
    const tuning = successValue(
      createCustomTuning(["C2", "C#2", "D2", "D#2", "E2", "F2"], "clustered"),
    );
    const scale = successValue(getScaleDefinition("major"));
    const first = successValue(
      generateScalePositions(scale, 0, { ...CONTEXT, tuning }, "3nps"),
    );
    const second = successValue(
      generateScalePositions(scale, 0, { ...CONTEXT, tuning }, "3nps"),
    );

    expect(second).toEqual(first);
    expect(first).toHaveLength(7);
    expect(
      first.every((position) => notesPerString(position).every((count) => count === 3)),
    ).toBe(true);
  });

  it("reports clipping as an unavailable pattern rather than drawing past fret 24", () => {
    const scale = successValue(getScaleDefinition("major"));
    const positions = successValue(
      generateScalePositions(
        scale,
        2,
        {
          ...CONTEXT,
          capoFret: 12,
          maxFret: 17,
        },
        "3nps",
      ),
    );

    expect(
      positions.every((position) => position.notes.every((note) => note.fret <= 17)),
    ).toBe(true);
    const unavailable = getScalePosition(
      scale,
      2,
      1,
      {
        ...CONTEXT,
        capoFret: 12,
        maxFret: 17,
      },
      "3nps",
    );
    expect(unavailable).toMatchObject({
      ok: false,
      errors: [{ field: "position" }],
    });
    if (!unavailable.ok) {
      expect(unavailable.errors[0]?.message).toContain(
        `Playable patterns: ${positions.map((position) => position.number).join(", ")}`,
      );
    }
  });
});

describe("CAGED major-scale geometry", () => {
  it("matches the F-sharp major hand positions and string locations", () => {
    const scale = successValue(getScaleDefinition("major"));
    const positions = successValue(generateScalePositions(scale, 6, CONTEXT));

    expect(positions.map((position) => position.patternId)).toEqual([
      "C",
      "A",
      "G",
      "E",
      "D",
    ]);
    expect(positions.map((position) => [position.startFret, position.endFret])).toEqual(
      [
        [1, 4],
        [4, 8],
        [6, 9],
        [8, 12],
        [10, 14],
      ],
    );
    expect(positions.map((position) => position.handPositionFret)).toEqual([
      1, 4, 6, 8, 10,
    ]);
    expect(
      positions.map((position) =>
        Array.from({ length: 6 }, (_, stringIndex) =>
          position.notes
            .filter((note) => note.stringIndex === stringIndex)
            .map((note) => note.fret),
        ),
      ),
    ).toEqual([
      [
        [1, 2, 4],
        [1, 2, 4],
        [1, 3, 4],
        [1, 3, 4],
        [2, 4],
        [1, 2, 4],
      ],
      [
        [4, 6, 7],
        [4, 6, 8],
        [4, 6, 8],
        [4, 6],
        [4, 6, 7],
        [4, 6, 7],
      ],
      [
        [6, 7, 9],
        [6, 8, 9],
        [6, 8, 9],
        [6, 8],
        [6, 7, 9],
        [6, 7, 9],
      ],
      [
        [9, 11],
        [8, 9, 11],
        [8, 9, 11],
        [8, 10, 11],
        [9, 11, 12],
        [9, 11],
      ],
      [
        [11, 13, 14],
        [11, 13, 14],
        [11, 13],
        [10, 11, 13],
        [11, 12, 14],
        [11, 13, 14],
      ],
    ]);
  });
});

describe("CAGED pattern identifiers", () => {
  it("rejects removed seven-note degree-window generation", () => {
    const scale = successValue(getScaleDefinition("major"));

    expect(
      generateScalePositions(scale, 2, CONTEXT, "degree-per-position"),
    ).toMatchObject({
      ok: false,
      errors: [{ field: "scale.positionSystem" }],
    });
  });

  it("uses C, A, G, E, D independently from 3NPS position numbers", () => {
    const scale = successValue(getScaleDefinition("major"));
    const positions = successValue(generateScalePositions(scale, 0, CONTEXT, "caged"));

    expect(positions.map((position) => position.patternId)).toEqual([
      "C",
      "A",
      "G",
      "E",
      "D",
    ]);
    expect(positions.every((position) => position.system === "caged")).toBe(true);
  });

  it("returns an explicit unsupported result for non-standard tuning", () => {
    const scale = successValue(getScaleDefinition("major"));

    expect(
      generateScalePositions(scale, 0, { ...CONTEXT, tuning: DROP_D_TUNING }, "caged"),
    ).toMatchObject({
      ok: false,
      errors: [{ code: "unsupported-combination" }],
    });
  });
});

function notesPerString(position: ScalePosition): readonly number[] {
  return Array.from(
    { length: 6 },
    (_, stringIndex) =>
      position.notes.filter((note) => note.stringIndex === stringIndex).length,
  );
}

function visibleRange(position: {
  readonly startFret: number;
  readonly endFret: number;
}): string {
  return `${position.startFret}:${position.endFret}`;
}

function positionShape(position: ScalePosition): string {
  return position.notes
    .map((note) => `${note.stringIndex}:${note.fret - position.startFret}`)
    .join(",");
}

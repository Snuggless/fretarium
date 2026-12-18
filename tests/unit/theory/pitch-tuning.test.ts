import { describe, expect, it } from "vitest";

import {
  DADGAD_TUNING,
  DROP_D_TUNING,
  HALF_STEP_DOWN_TUNING,
  OPEN_D_TUNING,
  OPEN_G_TUNING,
  STANDARD_TUNING,
  TUNING_PRESETS,
  areEnharmonic,
  createCustomTuning,
  enharmonicSpellings,
  formatNote,
  getTuningPreset,
  intervalBetween,
  noteAtFret,
  parseNote,
  spellPitchClass,
  stringsInDisplayOrder,
  transposeNote,
  transposePitchClass,
  type NoteEvent,
  type TheoryResult,
  type Tuning,
} from "@/lib/theory";

function successValue<T>(result: TheoryResult<T>): T {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error("Expected theory success.");
  }
  return result.value;
}

describe("pitch arithmetic and spelling", () => {
  it.each([
    ["C4", 0, 4, "C", "natural"],
    ["C#4", 1, 4, "C", "sharp"],
    ["Db4", 1, 4, "D", "flat"],
    ["B#3", 0, 4, "B", "sharp"],
    ["Cb4", 11, 3, "C", "flat"],
    ["c♯4", 1, 4, "C", "sharp"],
    ["d♭4", 1, 4, "D", "flat"],
  ] as const)(
    "parses %s with octave-aware enharmonic identity",
    (text, pitchClass, octave, letter, accidental) => {
      const parsed = successValue(parseNote(text));
      expect(parsed).toMatchObject({
        pitchClass,
        octave,
        spelling: { letter, accidental },
      });
    },
  );

  it.each(["", "H2", "C##4", "C 4", "4C", "C2.5", "C-1"] as const)(
    "rejects malformed or out-of-range note %s",
    (input) => {
      const result = parseNote(input);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0]?.field).toMatch(/^note/);
      }
    },
  );

  it("spells all twelve pitch classes consistently by preference", () => {
    const sharp = Array.from({ length: 12 }, (_, pitchClass) =>
      successValue(formatNote(spellPitchClass(pitchClass, "sharp"))),
    );
    const flat = Array.from({ length: 12 }, (_, pitchClass) =>
      successValue(formatNote(spellPitchClass(pitchClass, "flat"))),
    );

    expect(sharp).toEqual([
      "C",
      "C#",
      "D",
      "D#",
      "E",
      "F",
      "F#",
      "G",
      "G#",
      "A",
      "A#",
      "B",
    ]);
    expect(flat).toEqual([
      "C",
      "Db",
      "D",
      "Eb",
      "E",
      "F",
      "Gb",
      "G",
      "Ab",
      "A",
      "Bb",
      "B",
    ]);
  });

  it("wraps pitch classes and transposes octaves without changing identity", () => {
    expect(transposePitchClass(11, 2)).toBe(1);
    expect(transposePitchClass(0, -1)).toBe(11);
    expect(intervalBetween(11, 2)).toBe(3);

    const bSharp = successValue(parseNote("B#3"));
    const transposed = successValue(transposeNote(bSharp, 1, "flat"));
    expect(transposed.pitchClass).toBe(1);
    expect(transposed.octave).toBe(4);
    expect(transposed.spelling).toEqual({
      letter: "D",
      accidental: "flat",
      octave: 4,
    });
  });

  it("exposes authored enharmonic spellings and equivalence", () => {
    expect(
      enharmonicSpellings(0, 4).map((note) => successValue(formatNote(note))),
    ).toEqual(["C4", "B#3"]);
    expect(
      enharmonicSpellings(6).map((note) => successValue(formatNote(note))),
    ).toEqual(["F#", "Gb"]);
    expect(successValue(areEnharmonic("B#3", "C4"))).toBe(true);
    expect(successValue(areEnharmonic("C#4", "D4"))).toBe(false);
  });
});

describe("six-string tunings and capo fret calculation", () => {
  it("authors all six preset tunings in physical low-string order", () => {
    const names = [
      STANDARD_TUNING,
      DROP_D_TUNING,
      DADGAD_TUNING,
      OPEN_G_TUNING,
      OPEN_D_TUNING,
      HALF_STEP_DOWN_TUNING,
    ].map((tuning) =>
      tuning.strings
        .map((string) => successValue(formatNote(string.spelling)))
        .join(" "),
    );

    expect(names).toEqual([
      "E2 A2 D3 G3 B3 E4",
      "D2 A2 D3 G3 B3 E4",
      "D2 A2 D3 G3 A3 D4",
      "D2 G2 D3 G3 B3 D4",
      "D2 A2 D3 F#3 A3 D4",
      "Eb2 Ab2 Db3 Gb3 Bb3 Eb4",
    ]);
    expect(TUNING_PRESETS).toHaveLength(6);
    expect(getTuningPreset("standard").ok).toBe(true);
    expect(getTuningPreset("missing").ok).toBe(false);
  });

  it("validates the documented custom tuning fixture in physical string order", () => {
    const noteStrings = ["D2", "A2", "D3", "G3", "B3", "D4"] as const;
    const expectedStrings: readonly NoteEvent[] = noteStrings.map((note) =>
      successValue(parseNote(note)),
    );
    const result: TheoryResult<Tuning> = createCustomTuning(noteStrings);
    const tuning: Tuning = successValue(result);

    expect(tuning.strings).toHaveLength(6);
    expect(tuning.strings).toEqual(expectedStrings);

    const invalidResult: TheoryResult<Tuning> = createCustomTuning([
      "D10",
      ...noteStrings.slice(1),
    ]);
    expect(invalidResult).toEqual({
      ok: false,
      errors: [
        {
          code: "out-of-range",
          field: "tuning.strings[0].octave",
          message: "Note octave must be an integer from 0 through 9.",
        },
      ],
    });
  });

  it("permits duplicate pitches and rejects incomplete custom tunings", () => {
    const custom = successValue(
      createCustomTuning(["D2", "D2", "A2", "G3", "B3", "E4"]),
    );
    expect(custom.strings).toHaveLength(6);
    expect(custom.strings[0]?.pitchClass).toBe(custom.strings[1]?.pitchClass);
    expect(createCustomTuning(["E2", "A2", "D3", "G3", "B3"])).toMatchObject({
      ok: false,
      errors: [{ field: "tuning.strings", code: "out-of-range" }],
    });
    expect(createCustomTuning(["E", "A2", "D3", "G3", "B3", "E4"])).toMatchObject({
      ok: false,
      errors: [{ field: "tuning.strings[0].octave" }],
    });
  });

  it.each([
    [STANDARD_TUNING, 0, 0, 0, 4, 2],
    [STANDARD_TUNING, 0, 2, 2, 6, 2],
    [STANDARD_TUNING, 0, 12, 12, 4, 3],
    [DADGAD_TUNING, 5, 0, 0, 2, 4],
  ] as const)(
    "calculates physical note %j/%i at fret %i under capo %i",
    (tuning, stringIndex, physicalFret, capoFret, pitchClass, octave) => {
      const note = successValue(
        noteAtFret(tuning, stringIndex, physicalFret, capoFret),
      );
      expect(note.pitchClass).toBe(pitchClass);
      expect(note.octave).toBe(octave);
    },
  );

  it("rejects frets below capo and all field and range errors stay explicit", () => {
    expect(noteAtFret(STANDARD_TUNING, 0, 1, 2)).toMatchObject({
      ok: false,
      errors: [{ code: "out-of-range", field: "physicalFret" }],
    });
    expect(noteAtFret(STANDARD_TUNING, 6, 2, 0)).toMatchObject({
      ok: false,
      errors: [{ code: "out-of-range", field: "stringIndex" }],
    });
    expect(noteAtFret(STANDARD_TUNING, 0, 25, 0)).toMatchObject({
      ok: false,
      errors: [{ code: "out-of-range", field: "physicalFret" }],
    });
  });

  it("mirrors only display order and preserves all physical data", () => {
    const physical = Object.freeze([0, 1, 2, 3, 4, 5]);
    const left = stringsInDisplayOrder(physical, "left");
    const right = stringsInDisplayOrder(physical, "right");

    expect(left).toEqual([5, 4, 3, 2, 1, 0]);
    expect(right).toEqual([0, 1, 2, 3, 4, 5]);
    expect(physical).toEqual([0, 1, 2, 3, 4, 5]);
    expect(left).not.toBe(physical);
  });
});

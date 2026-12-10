import { describe, expect, it } from "vitest";

import {
  DEFAULT_VOICING_CONSTRAINTS,
  STANDARD_TUNING,
  analyzeKey,
  areEnharmonic,
  createChordSpec,
  createCustomTuning,
  formatNote,
  generateChordVoicings,
  generateScaleNotes,
  generateScalePositions,
  generateWholeNeckNotes,
  getChordPitchClasses,
  getDiatonicChord,
  getRequiredChordPitchClasses,
  getScaleDefinition,
  getScalePosition,
  noteAtFret,
  notePitchClass,
  parseNote,
  solveChordFingering,
  theoryFailure,
  theorySuccess,
  transposeNote,
  transposePitchClass,
  validateChordSpec,
  validateFretboardContext,
  validateScaleDefinition,
  validateTuning,
  getCircleOfFifths,
  expandProgressionTemplate,
  type FretboardContext,
  type Note,
  type ScaleDefinition,
  type TheoryResult,
  type Tuning,
} from "@/lib/theory";

const CONTEXT: FretboardContext = {
  tuning: STANDARD_TUNING,
  capoFret: 0,
  handedness: "right",
  maxFret: 12,
  accidentalPreference: "sharp",
};

function expectError(
  result: TheoryResult<unknown>,
  field: string,
  code?: "invalid-input" | "out-of-range" | "unsupported-definition" | "no-result",
): void {
  expect(result.ok).toBe(false);
  if (result.ok) {
    return;
  }
  expect(result.errors.some((error) => error.field === field)).toBe(true);
  if (code !== undefined) {
    expect(result.errors.find((error) => error.field === field)?.code).toBe(code);
  }
}

describe("pitch validation branches", () => {
  it("rejects non-string input and malformed note objects explicitly", () => {
    expectError(parseNote(null as unknown as string), "note", "invalid-input");
    expectError(notePitchClass(null as unknown as Note), "note");
    expectError(
      formatNote({ letter: "H", accidental: "natural" } as unknown as Note),
      "note",
    );
    expectError(
      formatNote({
        letter: "C",
        accidental: "natural",
        octave: 10,
      }),
      "note.octave",
      "out-of-range",
    );
  });

  it("rejects invalid transposition and sounding-octave overflow", () => {
    expectError(transposeNote("C4", 1.5), "semitones", "invalid-input");
    expectError(
      transposeNote({ letter: "H", accidental: "natural" } as unknown as Note, 1),
      "note",
    );
    expectError(transposeNote("B9", 24), "note.octave", "out-of-range");
    expect(transposeNote("B3", 1)).toMatchObject({
      ok: true,
      value: { pitchClass: 0, octave: 4 },
    });
    expect(transposeNote("C", 1, "flat")).toMatchObject({
      ok: true,
      value: { pitchClass: 1, spelling: { letter: "D", accidental: "flat" } },
    });
    expect(transposePitchClass(-14, 0)).toBe(10);
  });

  it("returns the first invalid side of enharmonic comparison", () => {
    expectError(areEnharmonic("bad", "C4"), "note");
    expectError(areEnharmonic("C4", "bad"), "note");
    expectError(
      areEnharmonic(
        { pitchClass: 12, spelling: { letter: "C", accidental: "natural" } },
        "C4",
      ),
      "note.pitchClass",
    );
  });

  it("freezes success and failure values and copied error entries", () => {
    const success = theorySuccess(Object.freeze([1, 2]));
    const failure = theoryFailure([
      { code: "invalid-input", field: "fixture", message: "fixture" },
    ]);
    if (!success.ok || failure.ok) {
      throw new Error("Expected the result constructors' discriminants.");
    }
    expect(Object.isFrozen(success)).toBe(true);
    expect(Object.isFrozen(success.value)).toBe(true);
    expect(Object.isFrozen(failure)).toBe(true);
    expect(Object.isFrozen(failure.errors)).toBe(true);
    expect(Object.isFrozen(failure.errors[0])).toBe(true);
  });
});

describe("tuning and context validation branches", () => {
  it("validates custom tuning identifiers, labels, counts, and entries", () => {
    expectError(
      createCustomTuning(["E2", "A2", "D3", "G3", "B3", "E4"], "", " "),
      "tuning.id",
    );
    expectError(
      createCustomTuning(["bad", "A2", "D3", "G3", "B3", "E4"]),
      "tuning.strings[0]",
    );
    expectError(
      createCustomTuning(null as unknown as readonly string[]),
      "tuning.strings",
    );
  });

  it("validates tuning object shape, note events, and agreement", () => {
    expectError(validateTuning(null), "tuning", "invalid-input");
    expectError(validateTuning({ id: "", label: "", strings: [] }), "tuning.id");
    const base = structuredClone(STANDARD_TUNING) as {
      id: string;
      label: string;
      strings: unknown[];
    };
    base.strings[0] = null;
    expectError(validateTuning(base), "tuning.strings[0]");

    base.strings[0] = {
      pitchClass: 4,
      octave: -1,
      spelling: { letter: "E", accidental: "natural", octave: -1 },
    };
    expectError(validateTuning(base), "tuning.strings[0].octave");

    base.strings[0] = {
      pitchClass: 4,
      octave: 2,
      spelling: null,
    };
    expectError(validateTuning(base), "tuning.strings[0].spelling");

    base.strings[0] = {
      pitchClass: 5,
      octave: 2,
      spelling: { letter: "E", accidental: "natural", octave: 2 },
    };
    expectError(validateTuning(base), "tuning.strings[0]");
  });

  it("returns every stable context range error", () => {
    expectError(
      validateFretboardContext(null as unknown as FretboardContext),
      "context",
    );
    const invalid = {
      ...CONTEXT,
      tuning: null,
      capoFret: 12,
      maxFret: 5,
      handedness: "ambidextrous",
      accidentalPreference: "double-sharp",
    } as unknown as FretboardContext;
    const result = validateFretboardContext(invalid);
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors.map((error) => error.field)).toEqual(
      expect.arrayContaining([
        "tuning",
        "maxFret",
        "handedness",
        "accidentalPreference",
      ]),
    );
  });

  it("validates capo and field values before deriving a fret note", () => {
    expectError(noteAtFret(STANDARD_TUNING, 0, 1, -1), "capoFret");
    expectError(noteAtFret(STANDARD_TUNING, 0, Number.NaN, 0), "physicalFret");
    expectError(
      noteAtFret({ ...STANDARD_TUNING, strings: [] } as unknown as Tuning, 0, 0, 0),
      "tuning.strings",
    );
  });
});

describe("chord validation branches", () => {
  it("validates complete chord shape and preferred root spelling", () => {
    expectError(validateChordSpec(null), "chord");
    expectError(
      validateChordSpec({ id: "", root: 12, quality: "mystery" }),
      "chord.id",
    );
    expect(
      createChordSpec("c", 0, "maj", {
        letter: "C",
        accidental: "natural",
      }),
    ).toMatchObject({ ok: true });
    expectError(
      createChordSpec("bad", 0, "maj", null as unknown as Note),
      "chord.preferredSpelling",
    );
    expectError(
      createChordSpec("bad", 0, "maj", {
        letter: "D",
        accidental: "natural",
      }),
      "chord.preferredSpelling",
    );
    expectError(
      createChordSpec("bad", 0, "maj", {
        letter: "H",
        accidental: "natural",
      } as unknown as Note),
      "chord.preferredSpelling",
    );
  });

  it("derives normal and required tones from valid chords only", () => {
    expect(getChordPitchClasses({ id: "c9", root: 0, quality: "9" })).toMatchObject({
      ok: true,
      value: [0, 4, 7, 10, 2],
    });
    expect(
      getRequiredChordPitchClasses({ id: "c9", root: 0, quality: "9" }),
    ).toMatchObject({
      ok: true,
      value: [0, 4, 10, 2],
    });
    expectError(getChordPitchClasses({ id: "", root: 0, quality: "maj" }), "chord.id");
    expectError(
      getRequiredChordPitchClasses({
        id: "",
        root: 0,
        quality: "maj",
      }),
      "chord.id",
    );
  });

  it("validates fingering input before searching", () => {
    expectError(solveChordFingering([], 0), "strings", "out-of-range");
    expectError(
      solveChordFingering(
        [{ kind: "note", physicalFret: -1, finger: 0 }, { kind: "muted" }] as never,
        -1,
      ),
      "capoFret",
    );
    expectError(
      solveChordFingering(
        [
          { kind: "note", physicalFret: 1, finger: 0 },
          { kind: "muted" },
          { kind: "muted" },
          { kind: "muted" },
          { kind: "muted" },
          { kind: "muted" },
        ],
        0,
        0 as 1,
      ),
      "maxFingers",
    );
  });

  it("validates voicing constraints and memoizes identical requests", () => {
    expectError(
      generateChordVoicings(
        { id: "c", root: 0, quality: "maj" },
        CONTEXT,
        null as unknown as typeof DEFAULT_VOICING_CONSTRAINTS,
      ),
      "constraints",
    );
    for (const [constraints, field] of [
      [{ ...DEFAULT_VOICING_CONSTRAINTS, maxFret: -1 }, "constraints.maxFret"],
      [{ ...DEFAULT_VOICING_CONSTRAINTS, maxFretSpan: 5 }, "constraints.maxFretSpan"],
      [{ ...DEFAULT_VOICING_CONSTRAINTS, maxFingers: 0 }, "constraints.maxFingers"],
      [
        { ...DEFAULT_VOICING_CONSTRAINTS, minimumSoundedStrings: 2 },
        "constraints.minimumSoundedStrings",
      ],
    ] as const) {
      expectError(
        generateChordVoicings(
          { id: "c", root: 0, quality: "maj" },
          CONTEXT,
          constraints as typeof DEFAULT_VOICING_CONSTRAINTS,
        ),
        field,
      );
    }
    const capoContext = { ...CONTEXT, capoFret: 10, maxFret: 12 };
    expectError(
      generateChordVoicings({ id: "c", root: 0, quality: "maj" }, capoContext, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 9,
      }),
      "constraints.maxFret",
    );

    const chord = { id: "cache", root: 0, quality: "maj" as const };
    const first = generateChordVoicings(chord, CONTEXT, {
      ...DEFAULT_VOICING_CONSTRAINTS,
      maxFret: 4,
    });
    const second = generateChordVoicings(chord, CONTEXT, {
      ...DEFAULT_VOICING_CONSTRAINTS,
      maxFret: 4,
    });
    expect(first.ok && second.ok && first.value === second.value).toBe(true);
  });
});

describe("scale and key validation branches", () => {
  it("rejects un-authored and invalid scale requests", () => {
    expectError(validateScaleDefinition(null as unknown as ScaleDefinition), "scale");
    expectError(
      validateScaleDefinition({
        ...STANDARD_TUNING,
        id: "major",
        intervals: [0],
      } as unknown as ScaleDefinition),
      "scale.id",
    );
    const major = getScaleDefinition("major");
    expect(major.ok).toBe(true);
    if (!major.ok) {
      return;
    }
    expectError(generateScaleNotes(major.value, 12), "scale.root");
    expectError(generateWholeNeckNotes(major.value, 12, CONTEXT), "scale.root");
  });

  it("reports empty neck ranges and invalid position indexes", () => {
    const chromaticallySilentTuning = createCustomTuning([
      "E2",
      "E2",
      "E2",
      "E2",
      "E2",
      "E2",
    ]);
    const pentatonic = getScaleDefinition("minor-pentatonic");
    expect(chromaticallySilentTuning.ok && pentatonic.ok).toBe(true);
    if (!chromaticallySilentTuning.ok || !pentatonic.ok) {
      return;
    }
    const context = {
      ...CONTEXT,
      tuning: chromaticallySilentTuning.value,
      maxFret: 0,
    };
    expectError(
      generateWholeNeckNotes(pentatonic.value, 10, context),
      "scale.notes",
      "no-result",
    );
    expectError(getScalePosition(pentatonic.value, 9, 0, CONTEXT), "position");
  });

  it("rejects invalid scale positions and propagated context failures", () => {
    const major = getScaleDefinition("major");
    expect(major.ok).toBe(true);
    if (!major.ok) {
      return;
    }
    expectError(generateScalePositions(major.value, 12, CONTEXT), "scale.root");
    expectError(
      generateScalePositions(major.value, 0, {
        ...CONTEXT,
        maxFret: -1,
      }),
      "maxFret",
    );
  });

  it("validates circle, diatonic degree, and damaged template inputs", () => {
    expectError(getCircleOfFifths("natural" as "sharp"), "preference");
    const key = analyzeKey(0, "major", "sharp");
    expect(getDiatonicChord(key, 4)).toMatchObject({
      ok: true,
      value: { romanNumeral: "IV" },
    });
    expectError(getDiatonicChord(key, 0), "scaleDegree");
    expectError(
      expandProgressionTemplate("I-V-vi-IV", {
        ...key,
        diatonicChords: [],
      }),
      "key.diatonicChords",
    );
  });
});

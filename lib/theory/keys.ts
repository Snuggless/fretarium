import { validateChordSpec } from "./chords";
import { isPitchClass, normalizePitchClass } from "./pitch";
import {
  theoryFailure,
  theorySuccess,
  type Accidental,
  type AccidentalPreference,
  type ChordQualityId,
  type ChordSpec,
  type CircleEntry,
  type DiatonicChord,
  type KeyAnalysis,
  type KeyMode,
  type Letter,
  type Note,
  type PitchClass,
  type ProgressionTemplate,
  type TheoryResult,
} from "./types";

const LETTERS = Object.freeze(["C", "D", "E", "F", "G", "A", "B"] as const);
const LETTER_SEMITONES: Readonly<Record<Letter, PitchClass>> = Object.freeze({
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
});
const MAJOR_INTERVALS = Object.freeze([0, 2, 4, 5, 7, 9, 11] as const);
const MINOR_INTERVALS = Object.freeze([0, 2, 3, 5, 7, 8, 10] as const);
const MAJOR_ROMANS = Object.freeze([
  "I",
  "ii",
  "iii",
  "IV",
  "V",
  "vi",
  "vii-dim",
] as const);
const MINOR_ROMANS = Object.freeze([
  "i",
  "ii-dim",
  "III",
  "iv",
  "v",
  "VI",
  "VII",
] as const);

type TonicName = Readonly<{
  letter: Letter;
  accidental: Accidental;
  sharps: number;
  flats: number;
}>;

const SHARP_MAJOR_NAMES: Readonly<Record<PitchClass, TonicName>> = Object.freeze({
  0: keyName("C", "natural", 0, 0),
  1: keyName("C", "sharp", 7, 0),
  2: keyName("D", "natural", 2, 0),
  3: keyName("E", "flat", 0, 3),
  4: keyName("E", "natural", 4, 0),
  5: keyName("F", "natural", 0, 1),
  6: keyName("F", "sharp", 6, 0),
  7: keyName("G", "natural", 1, 0),
  8: keyName("A", "flat", 0, 4),
  9: keyName("A", "natural", 3, 0),
  10: keyName("B", "flat", 0, 2),
  11: keyName("B", "natural", 5, 0),
});

const FLAT_MAJOR_NAMES: Readonly<Record<PitchClass, TonicName>> = Object.freeze({
  ...SHARP_MAJOR_NAMES,
  1: keyName("D", "flat", 0, 5),
  6: keyName("G", "flat", 0, 6),
});

const SHARP_MINOR_NAMES: Readonly<Record<PitchClass, TonicName>> = Object.freeze({
  0: keyName("C", "natural", 0, 3),
  1: keyName("C", "sharp", 4, 0),
  2: keyName("D", "natural", 0, 1),
  3: keyName("D", "sharp", 6, 0),
  4: keyName("E", "natural", 1, 0),
  5: keyName("F", "natural", 0, 4),
  6: keyName("F", "sharp", 3, 0),
  7: keyName("G", "natural", 0, 2),
  8: keyName("G", "sharp", 5, 0),
  9: keyName("A", "natural", 0, 0),
  10: keyName("A", "sharp", 7, 0),
  11: keyName("B", "natural", 2, 0),
});

const FLAT_MINOR_NAMES: Readonly<Record<PitchClass, TonicName>> = Object.freeze({
  ...SHARP_MINOR_NAMES,
  3: keyName("E", "flat", 0, 6),
  10: keyName("B", "flat", 0, 5),
});

export const CIRCLE_OF_FIFTHS_PITCH_CLASSES: readonly PitchClass[] = Object.freeze([
  0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5,
] as const);

export const PROGRESSION_TEMPLATES = Object.freeze([
  Object.freeze({
    id: "I-V-vi-IV",
    name: "I–V–vi–IV",
    degreeIndexes: Object.freeze([0, 4, 5, 3]),
  }),
  Object.freeze({
    id: "ii-V-I",
    name: "ii–V–I",
    degreeIndexes: Object.freeze([1, 4, 0]),
  }),
  Object.freeze({
    id: "12-bar-blues",
    name: "12-bar blues",
    degreeIndexes: Object.freeze([0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4]),
    qualityOverride: "7",
  }),
] as const satisfies readonly ProgressionTemplate[]);

export function analyzeKey(
  tonic: PitchClass,
  mode: KeyMode,
  preference: AccidentalPreference,
): KeyAnalysis {
  const tonicName = keyNameFor(tonic, mode, preference);
  const relativeTonic =
    mode === "major" ? normalizePitchClass(tonic - 3) : normalizePitchClass(tonic + 3);
  const relativeMode: KeyMode = mode === "major" ? "minor" : "major";
  const relativeSpelling = keyNameFor(relativeTonic, relativeMode, preference);
  const intervals = mode === "major" ? MAJOR_INTERVALS : MINOR_INTERVALS;
  const scalePitchClasses = Object.freeze(
    intervals.map((interval) => normalizePitchClass(tonic + interval)),
  );
  const scaleSpellings = Object.freeze(
    spellDiatonicScale(tonicName, scalePitchClasses),
  );
  const romanNumerals = mode === "major" ? MAJOR_ROMANS : MINOR_ROMANS;
  const diatonicChords = Object.freeze(
    scalePitchClasses.map((chordRoot, degreeIndex) =>
      createDiatonicChord(
        chordRoot,
        degreeIndex,
        scalePitchClasses,
        scaleSpellings,
        romanNumerals[degreeIndex] ?? "",
        tonic,
        mode,
      ),
    ),
  );

  return Object.freeze({
    tonic,
    mode,
    relativeTonic,
    tonicSpelling: noteFromTonicName(tonicName),
    relativeSpelling: noteFromTonicName(relativeSpelling),
    signature: Object.freeze({
      sharps: tonicName.sharps,
      flats: tonicName.flats,
    }),
    scalePitchClasses,
    scaleSpellings,
    diatonicChords,
  });
}

export function analyzeKeySafely(
  tonic: unknown,
  mode: unknown,
  preference: unknown,
): TheoryResult<KeyAnalysis> {
  if (!isPitchClass(tonic)) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "key.tonic",
        message: "Key tonic must be an integer from 0 through 11.",
      },
    ]);
  }
  if (mode !== "major" && mode !== "minor") {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "key.mode",
        message: "Key mode must be major or minor.",
      },
    ]);
  }
  if (preference !== "sharp" && preference !== "flat") {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "key.preference",
        message: "Accidental preference must be sharp or flat.",
      },
    ]);
  }
  return theorySuccess(analyzeKey(tonic, mode, preference));
}

export function getCircleOfFifths(
  preference: AccidentalPreference = "sharp",
): TheoryResult<readonly CircleEntry[]> {
  if (preference !== "sharp" && preference !== "flat") {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "preference",
        message: "Accidental preference must be sharp or flat.",
      },
    ]);
  }
  return theorySuccess(
    Object.freeze(
      CIRCLE_OF_FIFTHS_PITCH_CLASSES.map((tonic, position) =>
        Object.freeze({
          major: analyzeKey(tonic, "major", preference),
          minor: analyzeKey(normalizePitchClass(tonic - 3), "minor", preference),
          position,
        }),
      ),
    ),
  );
}

export function getRelativeKey(key: KeyAnalysis): TheoryResult<KeyAnalysis> {
  const preference = key.tonicSpelling.accidental === "flat" ? "flat" : "sharp";
  const mode: KeyMode = key.mode === "major" ? "minor" : "major";
  return analyzeKeySafely(key.relativeTonic, mode, preference);
}

export function getDiatonicChord(
  key: KeyAnalysis,
  scaleDegree: number,
): TheoryResult<DiatonicChord> {
  if (
    !Number.isSafeInteger(scaleDegree) ||
    scaleDegree < 1 ||
    scaleDegree > key.diatonicChords.length
  ) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "scaleDegree",
        message: `Scale degree must be an integer from 1 through ${key.diatonicChords.length}.`,
      },
    ]);
  }
  const chord = key.diatonicChords[scaleDegree - 1];
  return chord === undefined
    ? theoryFailure([
        {
          code: "no-result",
          field: "scaleDegree",
          message: "Requested diatonic chord is unavailable.",
        },
      ])
    : theorySuccess(chord);
}

export function getRomanNumeral(
  chord: ChordSpec,
  key: KeyAnalysis,
): TheoryResult<string> {
  const validated = validateChordSpec(chord);
  if (!validated.ok) {
    return validated;
  }
  const match = key.diatonicChords.find(
    (entry) =>
      entry.chord.root === validated.value.root &&
      entry.chord.quality === validated.value.quality,
  );
  return match === undefined
    ? theoryFailure([
        {
          code: "no-result",
          field: "chord.romanNumeral",
          message: "Chord is not a diatonic triad in the selected key.",
        },
      ])
    : theorySuccess(match.romanNumeral);
}

export function getProgressionTemplate(id: string): TheoryResult<ProgressionTemplate> {
  const normalized = id.toLowerCase().replaceAll("–", "-");
  const template = PROGRESSION_TEMPLATES.find(
    (candidate) => candidate.id.toLowerCase() === normalized,
  );
  return template === undefined
    ? theoryFailure([
        {
          code: "unsupported-definition",
          field: "template.id",
          message: `Unsupported progression template: ${id}.`,
        },
      ])
    : theorySuccess(template);
}

export function expandProgressionTemplate(
  templateId: string,
  key: KeyAnalysis,
): TheoryResult<readonly ChordSpec[]> {
  const template = getProgressionTemplate(templateId);
  if (!template.ok) {
    return template;
  }
  const chords: ChordSpec[] = [];
  for (const [stepIndex, degreeIndex] of template.value.degreeIndexes.entries()) {
    const source = key.diatonicChords[degreeIndex];
    if (source === undefined) {
      return theoryFailure([
        {
          code: "invalid-input",
          field: "key.diatonicChords",
          message: "Selected key does not contain the template degree.",
        },
      ]);
    }
    chords.push(
      Object.freeze({
        ...source.chord,
        id: `${template.value.id}:${stepIndex + 1}:${source.chord.id}`,
        ...(template.value.qualityOverride === undefined
          ? {}
          : { quality: template.value.qualityOverride }),
      }),
    );
  }
  return theorySuccess(Object.freeze(chords));
}

export function generateProgressionTemplate(
  key: KeyAnalysis,
  templateId: string,
): TheoryResult<readonly ChordSpec[]> {
  return expandProgressionTemplate(templateId, key);
}

function keyName(
  letter: Letter,
  accidental: Accidental,
  sharps: number,
  flats: number,
): TonicName {
  return Object.freeze({ letter, accidental, sharps, flats });
}

function keyNameFor(
  tonic: PitchClass,
  mode: KeyMode,
  preference: AccidentalPreference,
): TonicName {
  const names =
    mode === "major"
      ? preference === "sharp"
        ? SHARP_MAJOR_NAMES
        : FLAT_MAJOR_NAMES
      : preference === "sharp"
        ? SHARP_MINOR_NAMES
        : FLAT_MINOR_NAMES;
  return names[tonic] ?? keyName("C", "natural", 0, 0);
}

function noteFromTonicName(name: TonicName): Note {
  return Object.freeze({
    letter: name.letter,
    accidental: name.accidental,
  });
}

function spellDiatonicScale(
  tonic: TonicName,
  pitchClasses: readonly PitchClass[],
): readonly Note[] {
  const tonicLetterIndex = LETTERS.indexOf(tonic.letter);
  return pitchClasses.map((pitchClass, degreeIndex) => {
    const letter = LETTERS[(tonicLetterIndex + degreeIndex) % LETTERS.length];
    if (letter === undefined) {
      return Object.freeze({
        letter: tonic.letter,
        accidental: tonic.accidental,
      });
    }
    const naturalPitchClass = LETTER_SEMITONES[letter];
    const difference = normalizePitchClass(pitchClass - naturalPitchClass);
    const offset = difference > 6 ? difference - 12 : difference;
    const accidental: Accidental =
      offset === 1 ? "sharp" : offset === -1 ? "flat" : "natural";
    return Object.freeze({ letter, accidental });
  });
}

function createDiatonicChord(
  root: PitchClass,
  degreeIndex: number,
  scalePitchClasses: readonly PitchClass[],
  scaleSpellings: readonly Note[],
  romanNumeral: string,
  tonic: PitchClass,
  mode: KeyMode,
): DiatonicChord {
  const third = scalePitchClasses[(degreeIndex + 2) % scalePitchClasses.length] ?? root;
  const fifth = scalePitchClasses[(degreeIndex + 4) % scalePitchClasses.length] ?? root;
  const thirdInterval = normalizePitchClass(third - root);
  const fifthInterval = normalizePitchClass(fifth - root);
  const quality: ChordQualityId =
    thirdInterval === 4 && fifthInterval === 7
      ? "maj"
      : thirdInterval === 3 && fifthInterval === 7
        ? "min"
        : "dim";
  const rootSpelling =
    scaleSpellings[degreeIndex] ??
    Object.freeze({ letter: "C" as const, accidental: "natural" as const });
  return Object.freeze({
    chord: Object.freeze({
      id: `${tonic}-${mode}-degree-${degreeIndex + 1}-${quality}`,
      root,
      quality,
      preferredSpelling: rootSpelling,
    }),
    romanNumeral,
    degree: degreeIndex + 1,
    rootSpelling,
  });
}

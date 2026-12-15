import { isPitchClass, normalizePitchClass, spellPitchClass } from "./pitch";
import { validateFretboardContext } from "./tuning";
import {
  theoryFailure,
  theorySuccess,
  type AccidentalPreference,
  type FretboardContext,
  type FretboardNote,
  type Letter,
  type Note,
  type PitchClass,
  type ScalePositionSystem,
  type ScaleDefinition,
  type TheoryResult,
} from "./types";

function scale(
  id: string,
  name: string,
  description: string,
  intervals: readonly number[],
  positionSystem: ScalePositionSystem,
  parentPentatonicId?: string,
  modeDegreeIndex?: ScaleDefinition["modeDegreeIndex"],
): ScaleDefinition {
  return Object.freeze({
    id,
    name,
    description,
    intervals: Object.freeze([...intervals]),
    positionSystem,
    ...(parentPentatonicId === undefined ? {} : { parentPentatonicId }),
    ...(modeDegreeIndex === undefined ? {} : { modeDegreeIndex }),
  });
}

export const SCALE_DEFINITIONS = Object.freeze([
  scale(
    "major",
    "Major",
    "Bright seven-note scale with a major third and major seventh.",
    [0, 2, 4, 5, 7, 9, 11],
    "caged",
    undefined,
    0,
  ),
  scale(
    "natural-minor",
    "Natural minor",
    "Seven-note minor scale, also called the Aeolian mode.",
    [0, 2, 3, 5, 7, 8, 10],
    "caged",
    undefined,
    5,
  ),
  scale(
    "harmonic-minor",
    "Harmonic minor",
    "Natural minor with a raised seventh degree.",
    [0, 2, 3, 5, 7, 8, 11],
    "3nps",
  ),
  scale(
    "melodic-minor",
    "Melodic minor",
    "Minor scale with raised sixth and seventh degrees in its ascending form.",
    [0, 2, 3, 5, 7, 9, 11],
    "3nps",
  ),
  scale(
    "major-pentatonic",
    "Major pentatonic",
    "Five-note major scale without the fourth or seventh degrees.",
    [0, 2, 4, 7, 9],
    "five-box",
    "major-pentatonic",
  ),
  scale(
    "minor-pentatonic",
    "Minor pentatonic",
    "Five-note minor scale without the second or sixth degrees.",
    [0, 3, 5, 7, 10],
    "five-box",
    "minor-pentatonic",
  ),
  scale(
    "major-blues",
    "Major blues",
    "Major pentatonic with an added chromatic blue note.",
    [0, 2, 3, 4, 7, 9],
    "five-box",
    "major-pentatonic",
  ),
  scale(
    "minor-blues",
    "Minor blues",
    "Minor pentatonic with an added diminished fifth.",
    [0, 3, 5, 6, 7, 10],
    "five-box",
    "minor-pentatonic",
  ),
  scale(
    "ionian",
    "Ionian",
    "The first mode of the major scale.",
    [0, 2, 4, 5, 7, 9, 11],
    "caged",
    undefined,
    0,
  ),
  scale(
    "dorian",
    "Dorian",
    "Minor mode with a natural sixth degree.",
    [0, 2, 3, 5, 7, 9, 10],
    "caged",
    undefined,
    1,
  ),
  scale(
    "phrygian",
    "Phrygian",
    "Minor mode with a lowered second degree.",
    [0, 1, 3, 5, 7, 8, 10],
    "caged",
    undefined,
    2,
  ),
  scale(
    "lydian",
    "Lydian",
    "Major mode with a raised fourth degree.",
    [0, 2, 4, 6, 7, 9, 11],
    "caged",
    undefined,
    3,
  ),
  scale(
    "mixolydian",
    "Mixolydian",
    "Major mode with a lowered seventh degree.",
    [0, 2, 4, 5, 7, 9, 10],
    "caged",
    undefined,
    4,
  ),
  scale(
    "aeolian",
    "Aeolian",
    "The sixth mode of the major scale.",
    [0, 2, 3, 5, 7, 8, 10],
    "caged",
    undefined,
    5,
  ),
  scale(
    "locrian",
    "Locrian",
    "Diminished mode with lowered second and fifth degrees.",
    [0, 1, 3, 5, 6, 8, 10],
    "caged",
    undefined,
    6,
  ),
  scale(
    "whole-tone",
    "Whole tone",
    "Six-note scale made entirely from whole-step intervals.",
    [0, 2, 4, 6, 8, 10],
    "degree-per-position",
  ),
  scale(
    "harmonic-major",
    "Harmonic major",
    "Major scale with a lowered sixth degree.",
    [0, 2, 4, 5, 7, 8, 11],
    "3nps",
  ),
] as const);

export const SCALE_IDS = Object.freeze(
  SCALE_DEFINITIONS.map((definition) => definition.id),
);

const SCALE_BY_ID = new Map(
  SCALE_DEFINITIONS.map((definition) => [definition.id, definition]),
);

const LETTER_ORDER = Object.freeze([
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
] as const satisfies readonly Letter[]);
const NATURAL_PITCH_CLASSES = Object.freeze({
  A: 9,
  B: 11,
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
} satisfies Record<Letter, number>);
const SCALE_LETTER_OFFSETS: Readonly<Record<string, readonly number[]>> = Object.freeze(
  {
    major: [0, 1, 2, 3, 4, 5, 6],
    "natural-minor": [0, 1, 2, 3, 4, 5, 6],
    "harmonic-minor": [0, 1, 2, 3, 4, 5, 6],
    "melodic-minor": [0, 1, 2, 3, 4, 5, 6],
    "major-pentatonic": [0, 1, 2, 4, 5],
    "minor-pentatonic": [0, 2, 3, 4, 6],
    "major-blues": [0, 1, 2, 2, 4, 5],
    "minor-blues": [0, 2, 3, 4, 4, 6],
    ionian: [0, 1, 2, 3, 4, 5, 6],
    dorian: [0, 1, 2, 3, 4, 5, 6],
    phrygian: [0, 1, 2, 3, 4, 5, 6],
    lydian: [0, 1, 2, 3, 4, 5, 6],
    mixolydian: [0, 1, 2, 3, 4, 5, 6],
    aeolian: [0, 1, 2, 3, 4, 5, 6],
    locrian: [0, 1, 2, 3, 4, 5, 6],
    "harmonic-major": [0, 1, 2, 3, 4, 5, 6],
  },
);

function signedPitchDifference(from: number, to: number): number {
  const direct = normalizePitchClass(to - from);
  return direct > 6 ? direct - 12 : direct;
}

function spellScalePitch(
  scale: ScaleDefinition,
  root: PitchClass,
  degreeIndex: number,
  pitchClass: PitchClass,
  preference: AccidentalPreference,
  soundingOctave: number,
): Note {
  const rootSpelling = spellPitchClass(root, preference);
  const offsets = SCALE_LETTER_OFFSETS[scale.id];
  const offset = offsets?.[degreeIndex];
  if (offset === undefined) {
    return spellPitchClass(pitchClass, preference, undefined, soundingOctave);
  }

  const rootLetterIndex = LETTER_ORDER.indexOf(rootSpelling.letter);
  const letter = LETTER_ORDER[(rootLetterIndex + offset) % LETTER_ORDER.length];
  if (letter === undefined) {
    return spellPitchClass(pitchClass, preference, undefined, soundingOctave);
  }

  const difference = signedPitchDifference(NATURAL_PITCH_CLASSES[letter], pitchClass);
  if (Math.abs(difference) > 1) {
    return spellPitchClass(pitchClass, preference, undefined, soundingOctave);
  }
  const accidental =
    difference === 1
      ? ("sharp" as const)
      : difference === -1
        ? ("flat" as const)
        : ("natural" as const);
  const spellingOffset = accidental === "sharp" ? 1 : accidental === "flat" ? -1 : 0;
  const writtenOctave =
    soundingOctave - Math.floor((NATURAL_PITCH_CLASSES[letter] + spellingOffset) / 12);
  return Object.freeze({ letter, accidental, octave: writtenOctave });
}

export function getScaleDefinition(id: string): TheoryResult<ScaleDefinition> {
  const definition = SCALE_BY_ID.get(id);
  return definition === undefined
    ? theoryFailure([
        {
          code: "unsupported-definition",
          field: "scale.id",
          message: `Unsupported scale: ${id}.`,
        },
      ])
    : theorySuccess(definition);
}

export function getScaleNotes(
  scale: ScaleDefinition,
  root: PitchClass,
): readonly PitchClass[] {
  return Object.freeze(
    scale.intervals.map((interval) => normalizePitchClass(root + interval)),
  );
}

export function getScaleSpellings(
  scale: ScaleDefinition,
  root: PitchClass,
  preference: AccidentalPreference,
): readonly Note[] {
  return Object.freeze(
    getScaleNotes(scale, root).map((pitchClass, degreeIndex) => {
      const spelling = spellScalePitch(
        scale,
        root,
        degreeIndex,
        pitchClass,
        preference,
        0,
      );
      return Object.freeze({
        letter: spelling.letter,
        accidental: spelling.accidental,
      });
    }),
  );
}

export function generateScaleNotes(
  scale: ScaleDefinition,
  root: PitchClass,
): TheoryResult<readonly PitchClass[]> {
  const validated = validateScaleDefinition(scale);
  if (!validated.ok) {
    return validated;
  }
  if (!isPitchClass(root)) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "scale.root",
        message: "Scale root must be an integer from 0 through 11.",
      },
    ]);
  }
  return theorySuccess(getScaleNotes(validated.value, root));
}

export function generateWholeNeckNotes(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
): TheoryResult<readonly FretboardNote[]> {
  const validatedScale = validateScaleDefinition(scale);
  if (!validatedScale.ok) {
    return validatedScale;
  }
  if (!isPitchClass(root)) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "scale.root",
        message: "Scale root must be an integer from 0 through 11.",
      },
    ]);
  }
  const validatedContext = validateFretboardContext(context);
  if (!validatedContext.ok) {
    return validatedContext;
  }

  const scaleTones = getScaleNotes(validatedScale.value, root);
  const notes: FretboardNote[] = [];
  for (const [
    stringIndex,
    openNote,
  ] of validatedContext.value.tuning.strings.entries()) {
    if (openNote.octave === undefined) {
      continue;
    }
    for (
      let fret = validatedContext.value.capoFret;
      fret <= validatedContext.value.maxFret;
      fret += 1
    ) {
      const pitchClass = normalizePitchClass(openNote.pitchClass + fret);
      const degreeIndex = scaleTones.indexOf(pitchClass);
      if (degreeIndex < 0) {
        continue;
      }
      const soundingOctave = Math.floor(
        (openNote.octave * 12 + openNote.pitchClass + fret) / 12,
      );
      notes.push(
        Object.freeze({
          stringIndex,
          fret,
          pitchClass,
          spelling: spellScalePitch(
            validatedScale.value,
            root,
            degreeIndex,
            pitchClass,
            validatedContext.value.accidentalPreference,
            soundingOctave,
          ),
          interval: normalizePitchClass(pitchClass - root),
          scaleDegree: degreeIndex + 1,
          isRoot: pitchClass === root,
        }),
      );
    }
  }

  return notes.length > 0
    ? theorySuccess(Object.freeze(notes))
    : theoryFailure([
        {
          code: "no-result",
          field: "scale.notes",
          message: "The requested neck range contains no notes from the scale.",
        },
      ]);
}

export function validateScaleDefinition(
  scale: ScaleDefinition,
): TheoryResult<ScaleDefinition> {
  if (typeof scale !== "object" || scale === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "scale",
        message: "Scale definition must be an object.",
      },
    ]);
  }
  const known = SCALE_BY_ID.get(scale.id);
  if (
    known === undefined ||
    known.intervals.length !== scale.intervals.length ||
    known.intervals.some((interval, index) => interval !== scale.intervals[index])
  ) {
    return theoryFailure([
      {
        code: "unsupported-definition",
        field: "scale.id",
        message: "Scale definition is not in the authored v1 catalog.",
      },
    ]);
  }
  return theorySuccess(known);
}

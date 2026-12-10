import { isPitchClass, notePitchClass, normalizePitchClass } from "./pitch";
import {
  theoryFailure,
  theorySuccess,
  type ChordQuality,
  type ChordQualityId,
  type ChordSpec,
  type Note,
  type PitchClass,
  type TheoryError,
  type TheoryResult,
} from "./types";

function quality(
  id: ChordQualityId,
  displayName: string,
  intervals: readonly number[],
  requiredIntervals: readonly number[] = intervals,
): ChordQuality {
  return Object.freeze({
    id,
    displayName,
    intervals: Object.freeze([...intervals]),
    requiredIntervals: Object.freeze([...requiredIntervals]),
  });
}

export const CHORD_QUALITIES = Object.freeze([
  quality("maj", "Major", [0, 4, 7]),
  quality("min", "Minor", [0, 3, 7]),
  quality("5", "Power chord", [0, 7]),
  quality("7", "Dominant seventh", [0, 4, 7, 10], [0, 4, 10]),
  quality("maj7", "Major seventh", [0, 4, 7, 11], [0, 4, 11]),
  quality("m7", "Minor seventh", [0, 3, 7, 10], [0, 3, 10]),
  quality("dim", "Diminished", [0, 3, 6]),
  quality("dim7", "Diminished seventh", [0, 3, 6, 9]),
  quality("m7b5", "Half-diminished seventh", [0, 3, 6, 10]),
  quality("aug", "Augmented", [0, 4, 8]),
  quality("sus2", "Suspended second", [0, 2, 7]),
  quality("sus4", "Suspended fourth", [0, 5, 7]),
  quality("add9", "Added ninth", [0, 4, 7, 14], [0, 4, 14]),
  quality("6", "Major sixth", [0, 4, 7, 9]),
  quality("m6", "Minor sixth", [0, 3, 7, 9]),
  quality("9", "Dominant ninth", [0, 4, 7, 10, 14], [0, 4, 10, 14]),
  quality("maj9", "Major ninth", [0, 4, 7, 11, 14], [0, 4, 11, 14]),
  quality("m9", "Minor ninth", [0, 3, 7, 10, 14], [0, 3, 10, 14]),
] as const);

export const CHORD_QUALITY_IDS = Object.freeze(
  CHORD_QUALITIES.map((entry) => entry.id),
);

const CHORD_QUALITY_BY_ID = new Map<string, ChordQuality>(
  CHORD_QUALITIES.map((entry) => [entry.id, entry]),
);

export function getChordQuality(id: string): TheoryResult<ChordQuality> {
  const found = CHORD_QUALITY_BY_ID.get(id);
  return found === undefined
    ? theoryFailure([
        {
          code: "unsupported-definition",
          field: "chord.quality",
          message: `Unsupported chord quality: ${id}.`,
        },
      ])
    : theorySuccess(found);
}

export function createChordSpec(
  id: string,
  root: PitchClass,
  quality: ChordQualityId | (string & {}),
  preferredSpelling?: Note,
): TheoryResult<ChordSpec> {
  const result = validateChordSpec({
    id,
    root,
    quality,
    ...(preferredSpelling === undefined ? {} : { preferredSpelling }),
  });
  return result;
}

export function validateChordSpec(input: unknown): TheoryResult<ChordSpec> {
  if (typeof input !== "object" || input === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "chord",
        message: "Chord specification must be an object.",
      },
    ]);
  }

  const candidate = input as {
    id?: unknown;
    root?: unknown;
    quality?: unknown;
    preferredSpelling?: unknown;
  };
  const errors: TheoryError[] = [];
  if (
    typeof candidate.id !== "string" ||
    candidate.id.trim() === "" ||
    candidate.id.length > 80
  ) {
    errors.push({
      code: "invalid-input",
      field: "chord.id",
      message: "Chord id must contain 1 through 80 characters.",
    });
  }
  if (!isPitchClass(candidate.root)) {
    errors.push({
      code: "out-of-range",
      field: "chord.root",
      message: "Chord root must be an integer from 0 through 11.",
    });
  }
  if (
    typeof candidate.quality !== "string" ||
    !CHORD_QUALITY_BY_ID.has(candidate.quality)
  ) {
    errors.push({
      code: "unsupported-definition",
      field: "chord.quality",
      message: "Chord quality is not supported.",
    });
  }

  let preferredSpelling: Note | undefined;
  if (candidate.preferredSpelling !== undefined) {
    const spellingResult = validatePreferredSpelling(
      candidate.preferredSpelling,
      candidate.root,
    );
    if (!spellingResult.ok) {
      errors.push(...spellingResult.errors);
    } else {
      preferredSpelling = spellingResult.value;
    }
  }

  if (errors.length > 0) {
    return theoryFailure(errors);
  }

  return theorySuccess(
    Object.freeze({
      id: (candidate.id as string).trim(),
      root: candidate.root as PitchClass,
      quality: candidate.quality as ChordQualityId,
      ...(preferredSpelling === undefined ? {} : { preferredSpelling }),
    }),
  );
}

function validatePreferredSpelling(input: unknown, root: unknown): TheoryResult<Note> {
  if (typeof input !== "object" || input === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "chord.preferredSpelling",
        message: "Preferred spelling must be a note.",
      },
    ]);
  }
  const note = input as Note;
  const pitchClass = notePitchClass(note);
  if (!pitchClass.ok) {
    return theoryFailure(
      pitchClass.errors.map((error) => ({
        ...error,
        field: error.field.replace("note", "chord.preferredSpelling"),
      })),
    );
  }
  if (!isPitchClass(root) || pitchClass.value !== root) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "chord.preferredSpelling",
        message: "Preferred spelling must match the chord root.",
      },
    ]);
  }
  return theorySuccess(
    Object.freeze({
      letter: note.letter,
      accidental: note.accidental,
      ...(note.octave === undefined ? {} : { octave: note.octave }),
    }),
  );
}

export function getChordPitchClasses(
  chord: ChordSpec,
): TheoryResult<readonly PitchClass[]> {
  const validated = validateChordSpec(chord);
  if (!validated.ok) {
    return validated;
  }
  const definition = getChordQuality(validated.value.quality);
  if (!definition.ok) {
    return definition;
  }
  return theorySuccess(
    Object.freeze(
      definition.value.intervals.map((interval) =>
        normalizePitchClass(validated.value.root + interval),
      ),
    ),
  );
}

export function getRequiredChordPitchClasses(
  chord: ChordSpec,
): TheoryResult<readonly PitchClass[]> {
  const validated = validateChordSpec(chord);
  if (!validated.ok) {
    return validated;
  }
  const definition = getChordQuality(validated.value.quality);
  if (!definition.ok) {
    return definition;
  }
  return theorySuccess(
    Object.freeze(
      definition.value.requiredIntervals.map((interval) =>
        normalizePitchClass(validated.value.root + interval),
      ),
    ),
  );
}

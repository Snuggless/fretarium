import {
  theoryFailure,
  theorySuccess,
  type Accidental,
  type AccidentalPreference,
  type KeyAnalysis,
  type Letter,
  type Note,
  type NoteEvent,
  type PitchClass,
  type TheoryResult,
} from "./types";

const LETTER_SEMITONES: Readonly<Record<Letter, PitchClass>> = Object.freeze({
  A: 9,
  B: 11,
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
});

const SHARP_NAMES = Object.freeze([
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
] as const);

const FLAT_NAMES = Object.freeze([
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
] as const);

const NOTE_PATTERN = /^([A-Ga-g])([#\u266fb\u266d]?)(-?(?:0|[1-9]\d*))?$/u;

function asPitchClass(value: number): PitchClass {
  return value as PitchClass;
}

export function isPitchClass(value: unknown): value is PitchClass {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 11;
}

export function normalizePitchClass(value: number): PitchClass {
  return asPitchClass(((Math.trunc(value) % 12) + 12) % 12);
}

export function parseNote(input: string): TheoryResult<NoteEvent> {
  if (typeof input !== "string") {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "note",
        message: "Note must be a string.",
      },
    ]);
  }

  const trimmed = input.trim();
  const match = NOTE_PATTERN.exec(trimmed);

  if (!match) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "note",
        message:
          "Note must use A-G with at most one sharp or flat and an optional integer octave.",
      },
    ]);
  }

  const letter = match[1]?.toUpperCase() as Letter;
  const accidentalToken = match[2] ?? "";
  const accidental: Accidental =
    accidentalToken === "#" || accidentalToken === "\u266f"
      ? "sharp"
      : accidentalToken === "b" || accidentalToken === "\u266d"
        ? "flat"
        : "natural";
  const octaveToken = match[3];
  const writtenOctave = octaveToken === undefined ? undefined : Number(octaveToken);

  if (
    writtenOctave !== undefined &&
    (!Number.isSafeInteger(writtenOctave) || writtenOctave < 0 || writtenOctave > 9)
  ) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "note.octave",
        message: "Note octave must be an integer from 0 through 9.",
      },
    ]);
  }

  const offset = accidental === "sharp" ? 1 : accidental === "flat" ? -1 : 0;
  const absolute = LETTER_SEMITONES[letter] + offset;
  const pitchClass = normalizePitchClass(absolute);
  const spelling = Object.freeze(
    writtenOctave === undefined
      ? { letter, accidental }
      : { letter, accidental, octave: writtenOctave },
  );
  const octave =
    writtenOctave === undefined ? undefined : writtenOctave + Math.floor(absolute / 12);
  if (octave !== undefined && (octave < 0 || octave > 9)) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "note.octave",
        message: "The sounding note octave must be from 0 through 9.",
      },
    ]);
  }
  const event =
    octave === undefined ? { pitchClass, spelling } : { pitchClass, octave, spelling };

  return theorySuccess(Object.freeze(event));
}

export function notePitchClass(note: Note): TheoryResult<PitchClass> {
  if (typeof note !== "object" || note === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "note",
        message: "Note must be an object.",
      },
    ]);
  }

  const formatted = formatNote(note);
  if (!formatted.ok) {
    return formatted;
  }
  const parsed = parseNote(formatted.value);
  return parsed.ok
    ? theorySuccess(parsed.value.pitchClass)
    : theoryFailure(parsed.errors);
}

export function formatNote(note: Note): TheoryResult<string> {
  if (
    typeof note !== "object" ||
    note === null ||
    !("letter" in note) ||
    !("accidental" in note) ||
    typeof note.letter !== "string" ||
    !/^[A-G]$/u.test(note.letter) ||
    !["natural", "sharp", "flat"].includes(note.accidental)
  ) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "note",
        message: "Note spelling must contain a valid letter and accidental.",
      },
    ]);
  }

  if (
    note.octave !== undefined &&
    (!Number.isSafeInteger(note.octave) || note.octave < 0 || note.octave > 9)
  ) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "note.octave",
        message: "Note octave must be an integer from 0 through 9.",
      },
    ]);
  }

  const accidental =
    note.accidental === "sharp" ? "#" : note.accidental === "flat" ? "b" : "";
  return theorySuccess(
    `${note.letter}${accidental}${note.octave === undefined ? "" : note.octave}`,
  );
}

export function spellPitchClass(
  pitchClass: PitchClass,
  preference: AccidentalPreference,
  keyContext?: KeyAnalysis,
  octave?: number,
): Note {
  const normalized = normalizePitchClass(pitchClass);
  const contextualIndex = keyContext?.scalePitchClasses.indexOf(normalized) ?? -1;
  const base =
    contextualIndex >= 0 ? keyContext?.scaleSpellings[contextualIndex] : undefined;

  if (base !== undefined) {
    return octave === undefined
      ? Object.freeze({
          letter: base.letter,
          accidental: base.accidental,
        })
      : spellingAtSoundingOctave(base.letter, base.accidental, normalized, octave);
  }

  const name =
    (preference === "sharp" ? SHARP_NAMES[normalized] : FLAT_NAMES[normalized]) ?? "C";
  const letter = name[0] as Letter;
  const accidental: Accidental = name.includes("#")
    ? "sharp"
    : name.includes("b")
      ? "flat"
      : "natural";
  return octave === undefined
    ? Object.freeze({ letter, accidental })
    : spellingAtSoundingOctave(letter, accidental, normalized, octave);
}

function spellingAtSoundingOctave(
  letter: Letter,
  accidental: Accidental,
  _pitchClass: PitchClass,
  soundingOctave: number,
): Note {
  const offset = accidental === "sharp" ? 1 : accidental === "flat" ? -1 : 0;
  const writtenOctave =
    soundingOctave - Math.floor((LETTER_SEMITONES[letter] + offset) / 12);
  return Object.freeze({ letter, accidental, octave: writtenOctave });
}

export function transposePitchClass(
  pitchClass: PitchClass,
  semitones: number,
): PitchClass {
  return normalizePitchClass(pitchClass + semitones);
}

export function intervalBetween(from: PitchClass, to: PitchClass): number {
  return normalizePitchClass(to - from);
}

export function transposeNote(
  note: NoteEvent | Note | string,
  semitones: number,
  preference: AccidentalPreference = "sharp",
): TheoryResult<NoteEvent> {
  if (!Number.isSafeInteger(semitones)) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "semitones",
        message: "Semitone transposition must be an integer.",
      },
    ]);
  }

  const event =
    typeof note === "string"
      ? parseNote(note)
      : "pitchClass" in note
        ? theorySuccess(note)
        : (() => {
            const formatted = formatNote(note);
            if (!formatted.ok) {
              return formatted;
            }
            return parseNote(formatted.value);
          })();

  if (!event.ok) {
    return event;
  }

  const absoluteShifted =
    event.value.pitchClass +
    semitones +
    (event.value.octave === undefined ? 0 : event.value.octave * 12);
  const pitchClass = normalizePitchClass(absoluteShifted);

  if (event.value.octave === undefined) {
    return theorySuccess(
      Object.freeze({
        pitchClass,
        spelling: spellPitchClass(pitchClass, preference),
      }),
    );
  }

  const octave = Math.floor(absoluteShifted / 12);
  if (octave < 0 || octave > 9) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "note.octave",
        message: "Transposed sounding octave must be from 0 through 9.",
      },
    ]);
  }
  return theorySuccess(
    Object.freeze({
      pitchClass,
      octave,
      spelling: spellPitchClass(pitchClass, preference, undefined, octave),
    }),
  );
}

export function enharmonicSpellings(
  pitchClass: PitchClass,
  soundingOctave?: number,
): readonly Note[] {
  const normalized = normalizePitchClass(pitchClass);
  const entries: Note[] = [];

  for (const letter of ["C", "D", "E", "F", "G", "A", "B"] as const) {
    const natural = LETTER_SEMITONES[letter];
    const offset = normalized - natural;
    const adjustedOffset =
      offset > 6 ? offset - 12 : offset < -6 ? offset + 12 : offset;
    const accidental: Accidental =
      adjustedOffset === 1
        ? "sharp"
        : adjustedOffset === -1
          ? "flat"
          : adjustedOffset === 0
            ? "natural"
            : "natural";
    if (![0, 1, -1].includes(adjustedOffset)) {
      continue;
    }

    entries.push(
      soundingOctave === undefined
        ? Object.freeze({ letter, accidental })
        : spellingAtSoundingOctave(letter, accidental, normalized, soundingOctave),
    );
  }

  return Object.freeze(entries);
}

export function areEnharmonic(
  first: Note | NoteEvent | string,
  second: Note | NoteEvent | string,
): TheoryResult<boolean> {
  const firstPitch = pitchClassOf(first);
  if (!firstPitch.ok) {
    return firstPitch;
  }
  const secondPitch = pitchClassOf(second);
  if (!secondPitch.ok) {
    return secondPitch;
  }
  return theorySuccess(firstPitch.value === secondPitch.value);
}

function pitchClassOf(value: Note | NoteEvent | string): TheoryResult<PitchClass> {
  if (typeof value === "string") {
    const parsed = parseNote(value);
    return parsed.ok
      ? theorySuccess(parsed.value.pitchClass)
      : theoryFailure(parsed.errors);
  }
  if ("pitchClass" in value) {
    return isPitchClass(value.pitchClass)
      ? theorySuccess(value.pitchClass)
      : theoryFailure([
          {
            code: "out-of-range",
            field: "note.pitchClass",
            message: "Pitch class must be an integer from 0 through 11.",
          },
        ]);
  }
  return notePitchClass(value);
}

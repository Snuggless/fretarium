import { parseNote, spellPitchClass, transposePitchClass } from "./pitch";
import {
  theoryFailure,
  theorySuccess,
  type AccidentalPreference,
  type FretboardContext,
  type Handedness,
  type Note,
  type NoteEvent,
  type TheoryError,
  type TheoryResult,
  type Tuning,
} from "./types";

function preset(id: string, label: string, notes: readonly string[]): Tuning {
  const strings = notes.map((note, index) => {
    const parsed = parseNote(note);
    if (!parsed.ok) {
      throw new Error(`Invalid built-in tuning at ${id}.${index}`);
    }
    return parsed.value;
  });
  return Object.freeze({
    id,
    label,
    strings: Object.freeze(strings),
  });
}

export const STANDARD_TUNING = preset("standard", "Standard", [
  "E2",
  "A2",
  "D3",
  "G3",
  "B3",
  "E4",
]);

export const DROP_D_TUNING = preset("drop-d", "Drop D", [
  "D2",
  "A2",
  "D3",
  "G3",
  "B3",
  "E4",
]);

export const DADGAD_TUNING = preset("dadgad", "DADGAD", [
  "D2",
  "A2",
  "D3",
  "G3",
  "A3",
  "D4",
]);

export const OPEN_G_TUNING = preset("open-g", "Open G", [
  "D2",
  "G2",
  "D3",
  "G3",
  "B3",
  "D4",
]);

export const OPEN_D_TUNING = preset("open-d", "Open D", [
  "D2",
  "A2",
  "D3",
  "F#3",
  "A3",
  "D4",
]);

export const HALF_STEP_DOWN_TUNING = preset("half-step-down", "Half-step down", [
  "Eb2",
  "Ab2",
  "Db3",
  "Gb3",
  "Bb3",
  "Eb4",
]);

export const TUNING_PRESETS = Object.freeze([
  STANDARD_TUNING,
  DROP_D_TUNING,
  DADGAD_TUNING,
  OPEN_G_TUNING,
  OPEN_D_TUNING,
  HALF_STEP_DOWN_TUNING,
] as const);

export const TUNING_PRESET_IDS = Object.freeze(TUNING_PRESETS.map((entry) => entry.id));

export function getTuningPreset(id: string): TheoryResult<Tuning> {
  const tuning = TUNING_PRESETS.find((entry) => entry.id === id);
  return tuning === undefined
    ? theoryFailure([
        {
          code: "unsupported-definition",
          field: "tuning.id",
          message: `Unsupported tuning preset: ${id}.`,
        },
      ])
    : theorySuccess(tuning);
}

export function createCustomTuning(
  notes: readonly string[],
  id = "custom",
  label = "Custom tuning",
): TheoryResult<Tuning> {
  const errors: TheoryError[] = [];
  if (!Array.isArray(notes) || notes.length !== 6) {
    errors.push({
      code: "out-of-range",
      field: "tuning.strings",
      message: "A six-string tuning must contain exactly six notes.",
    });
  }
  if (typeof id !== "string" || id.trim() === "") {
    errors.push({
      code: "invalid-input",
      field: "tuning.id",
      message: "Tuning id must be non-empty.",
    });
  }
  if (typeof label !== "string" || label.trim() === "") {
    errors.push({
      code: "invalid-input",
      field: "tuning.label",
      message: "Tuning label must be non-empty.",
    });
  }
  if (errors.length > 0) {
    return theoryFailure(errors);
  }

  const strings: NoteEvent[] = [];
  notes.forEach((note, index) => {
    const parsed = parseNote(note);
    if (!parsed.ok) {
      for (const error of parsed.errors) {
        errors.push({
          ...error,
          field: `tuning.strings[${index}]${error.field.startsWith("note.") ? error.field.slice(4) : ""}`,
        });
      }
      return;
    }
    if (parsed.value.octave === undefined) {
      errors.push({
        code: "invalid-input",
        field: `tuning.strings[${index}].octave`,
        message: "Open tuning notes must include an octave.",
      });
      return;
    }
    strings.push(parsed.value);
  });

  return errors.length > 0
    ? theoryFailure(errors)
    : theorySuccess(
        Object.freeze({
          id: id.trim(),
          label: label.trim(),
          strings: Object.freeze(strings),
        }),
      );
}

export function validateTuning(input: unknown): TheoryResult<Tuning> {
  if (typeof input !== "object" || input === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "tuning",
        message: "Tuning must be an object.",
      },
    ]);
  }

  const candidate = input as {
    id?: unknown;
    label?: unknown;
    strings?: unknown;
  };
  const errors: TheoryError[] = [];
  if (typeof candidate.id !== "string" || candidate.id.trim() === "") {
    errors.push({
      code: "invalid-input",
      field: "tuning.id",
      message: "Tuning id must be non-empty.",
    });
  }
  if (typeof candidate.label !== "string" || candidate.label.trim() === "") {
    errors.push({
      code: "invalid-input",
      field: "tuning.label",
      message: "Tuning label must be non-empty.",
    });
  }
  if (!Array.isArray(candidate.strings) || candidate.strings.length !== 6) {
    errors.push({
      code: "out-of-range",
      field: "tuning.strings",
      message: "A tuning must contain exactly six strings.",
    });
    return theoryFailure(errors);
  }

  const strings: NoteEvent[] = [];
  candidate.strings.forEach((entry, index) => {
    const event = validateNoteEvent(entry, `tuning.strings[${index}]`);
    if (!event.ok) {
      errors.push(...event.errors);
      return;
    }
    strings.push(event.value);
  });

  return errors.length > 0
    ? theoryFailure(errors)
    : theorySuccess(
        Object.freeze({
          id: (candidate.id as string).trim(),
          label: (candidate.label as string).trim(),
          strings: Object.freeze(strings),
        }),
      );
}

function validateNoteEvent(input: unknown, field: string): TheoryResult<NoteEvent> {
  if (typeof input !== "object" || input === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field,
        message: "Tuning string must be a note event.",
      },
    ]);
  }

  const candidate = input as {
    pitchClass?: unknown;
    octave?: unknown;
    spelling?: unknown;
  };
  if (
    typeof candidate.octave !== "number" ||
    !Number.isSafeInteger(candidate.octave) ||
    candidate.octave < 0 ||
    candidate.octave > 9
  ) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: `${field}.octave`,
        message: "Open tuning note octave must be an integer from 0 through 9.",
      },
    ]);
  }

  const formatted = formatSpelling(candidate.spelling, `${field}.spelling`);
  if (!formatted.ok) {
    return formatted;
  }
  const parsed = parseNote(formatted.value);
  if (!parsed.ok || parsed.value.octave === undefined) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: `${field}.spelling`,
        message: "Tuning string spelling is invalid.",
      },
    ]);
  }
  if (
    parsed.value.octave !== candidate.octave ||
    candidate.pitchClass !== parsed.value.pitchClass
  ) {
    return theoryFailure([
      {
        code: "invalid-input",
        field,
        message: "Tuning string pitch class, octave, and spelling disagree.",
      },
    ]);
  }
  return theorySuccess(parsed.value);
}

function formatSpelling(input: unknown, field: string): TheoryResult<string> {
  if (typeof input !== "object" || input === null) {
    return theoryFailure([
      { code: "invalid-input", field, message: "Note spelling is required." },
    ]);
  }
  const spelling = input as Partial<Note>;
  const accidentalToken =
    spelling.accidental === "sharp"
      ? "#"
      : spelling.accidental === "flat"
        ? "b"
        : spelling.accidental === "natural"
          ? ""
          : null;
  if (
    typeof spelling.letter !== "string" ||
    !/^[A-G]$/u.test(spelling.letter) ||
    accidentalToken === null ||
    typeof spelling.octave !== "number"
  ) {
    return theoryFailure([
      {
        code: "invalid-input",
        field,
        message: "Note spelling must contain a letter, accidental, and octave.",
      },
    ]);
  }
  return theorySuccess(`${spelling.letter}${accidentalToken}${spelling.octave}`);
}

export function noteAtFret(
  tuning: Tuning,
  stringIndex: number,
  physicalFret: number,
  capoFret: number,
  preference: AccidentalPreference = "sharp",
): TheoryResult<NoteEvent> {
  const validated = validateTuning(tuning);
  if (!validated.ok) {
    return validated;
  }
  if (!Number.isInteger(stringIndex) || stringIndex < 0 || stringIndex > 5) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "stringIndex",
        message: "Physical string index must be an integer from 0 through 5.",
      },
    ]);
  }
  if (!Number.isSafeInteger(capoFret) || capoFret < 0 || capoFret > 24) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "capoFret",
        message: "Capo fret must be an integer from 0 through 24.",
      },
    ]);
  }
  if (!Number.isSafeInteger(physicalFret) || physicalFret < 0 || physicalFret > 24) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "physicalFret",
        message: "Physical fret must be an integer from 0 through 24.",
      },
    ]);
  }
  if (physicalFret < capoFret) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "physicalFret",
        message: "Playable physical fret cannot be below the capo fret.",
      },
    ]);
  }
  if (preference !== "sharp" && preference !== "flat") {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "accidentalPreference",
        message: "Accidental preference must be sharp or flat.",
      },
    ]);
  }

  const open = validated.value.strings[stringIndex];
  if (open === undefined || open.octave === undefined) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: `tuning.strings[${stringIndex}]`,
        message: "Tuning string is missing a valid octave.",
      },
    ]);
  }

  const absolutePitch = open.octave * 12 + open.pitchClass + physicalFret;
  const pitchClass = transposePitchClass(open.pitchClass, physicalFret);
  const octave = Math.floor(absolutePitch / 12);
  return theorySuccess(
    Object.freeze({
      pitchClass,
      octave,
      spelling: spellPitchClass(pitchClass, preference, undefined, octave),
    }),
  );
}

export function validateFretboardContext(
  context: FretboardContext,
): TheoryResult<FretboardContext> {
  if (typeof context !== "object" || context === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "context",
        message: "Fretboard context must be an object.",
      },
    ]);
  }

  const errors: TheoryError[] = [];
  const tuning = validateTuning(context.tuning);
  if (!tuning.ok) {
    errors.push(...tuning.errors);
  }
  if (
    !Number.isSafeInteger(context.capoFret) ||
    context.capoFret < 0 ||
    context.capoFret > 24
  ) {
    errors.push({
      code: "out-of-range",
      field: "capoFret",
      message: "Capo fret must be an integer from 0 through 24.",
    });
  }
  if (
    !Number.isSafeInteger(context.maxFret) ||
    context.maxFret < 0 ||
    context.maxFret > 24
  ) {
    errors.push({
      code: "out-of-range",
      field: "maxFret",
      message: "Maximum fret must be an integer from 0 through 24.",
    });
  } else if (
    Number.isSafeInteger(context.capoFret) &&
    context.capoFret > context.maxFret
  ) {
    errors.push({
      code: "out-of-range",
      field: "maxFret",
      message: "Maximum fret cannot be below the capo fret.",
    });
  }
  if (context.handedness !== "left" && context.handedness !== "right") {
    errors.push({
      code: "invalid-input",
      field: "handedness",
      message: "Handedness must be right or left.",
    });
  }
  if (
    context.accidentalPreference !== "sharp" &&
    context.accidentalPreference !== "flat"
  ) {
    errors.push({
      code: "invalid-input",
      field: "accidentalPreference",
      message: "Accidental preference must be sharp or flat.",
    });
  }

  return errors.length > 0 || !tuning.ok
    ? theoryFailure(errors)
    : theorySuccess(
        Object.freeze({
          tuning: tuning.value,
          capoFret: context.capoFret,
          handedness: context.handedness,
          maxFret: context.maxFret,
          accidentalPreference: context.accidentalPreference,
        }),
      );
}

export function stringsInDisplayOrder<T>(
  values: readonly T[],
  handedness: Handedness,
): readonly T[] {
  const copy = [...values];
  return Object.freeze(handedness === "left" ? copy.reverse() : copy);
}

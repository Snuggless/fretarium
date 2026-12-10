import { z } from "zod";

import {
  CHORD_QUALITY_IDS,
  formatNote,
  notePitchClass,
  parseNote,
  TUNING_PRESETS,
  TUNING_PRESET_IDS,
} from "@/lib/theory";
import type {
  AppSettings,
  StateEnvelopeV1,
  ValidationIssue,
  ValidationResult,
} from "@/lib/state/types";

export const MAX_IMPORT_BYTES = 1_048_576;
export const MAX_PROGRESSIONS = 100;
export const MAX_CHORDS_PER_PROGRESSION = 256;
export const MAX_PROGRESSION_NAME_LENGTH = 80;

const LETTERS = ["A", "B", "C", "D", "E", "F", "G"] as const;
const ACCIDENTALS = ["natural", "sharp", "flat"] as const;

const NoteSchema = z.strictObject({
  letter: z.enum(LETTERS),
  accidental: z.enum(ACCIDENTALS),
  octave: z.number().int().min(0).max(9).optional(),
});

const NoteEventSchema = z
  .strictObject({
    pitchClass: z.number().int().min(0).max(11),
    octave: z.number().int().min(0).max(9).optional(),
    spelling: NoteSchema,
  })
  .superRefine((event, context) => {
    const formatted = formatNote(event.spelling);
    const parsed = formatted.ok ? parseNote(formatted.value) : undefined;
    if (
      parsed !== undefined &&
      parsed.ok &&
      parsed.value.pitchClass !== event.pitchClass
    ) {
      context.addIssue({
        code: "custom",
        path: ["pitchClass"],
        message: "must agree with the note spelling",
      });
    }
    if (
      parsed !== undefined &&
      parsed.ok &&
      event.octave !== undefined &&
      parsed.value.octave !== event.octave
    ) {
      context.addIssue({
        code: "custom",
        path: ["octave"],
        message: "must agree with the spelling octave",
      });
    }
  });

const TuningSchema = z
  .strictObject({
    id: z
      .string()
      .min(1)
      .max(40)
      .refine(
        (id) =>
          id === "custom" || TUNING_PRESET_IDS.some((presetId) => presetId === id),
        "must be a supported tuning",
      ),
    label: z.string().trim().min(1).max(80),
    strings: z.array(NoteEventSchema).length(6),
  })
  .superRefine((tuning, context) => {
    if (tuning.id === "custom") {
      return;
    }
    const preset = TUNING_PRESETS.find((entry) => entry.id === tuning.id);
    if (
      preset !== undefined &&
      (tuning.label !== preset.label ||
        JSON.stringify(tuning.strings) !== JSON.stringify(preset.strings))
    ) {
      context.addIssue({
        code: "custom",
        path: ["id"],
        message: "preset tuning data must match the supported definition",
      });
    }
  });

const AppSettingsSchema = z.strictObject({
  tuning: TuningSchema,
  capoFret: z.number().int().min(0).max(12),
  handedness: z.enum(["right", "left"]),
  accidentalPreference: z.enum(["sharp", "flat"]),
  theme: z.enum(["system", "light", "dark"]),
}) satisfies z.ZodType<AppSettings>;

const ChordSpecSchema = z
  .strictObject({
    id: z.string().trim().min(1).max(80),
    root: z.number().int().min(0).max(11),
    quality: z
      .string()
      .refine(
        (quality) => CHORD_QUALITY_IDS.some((qualityId) => qualityId === quality),
        "must be a supported chord quality",
      ),
    preferredSpelling: NoteSchema.optional(),
  })
  .superRefine((chord, context) => {
    if (chord.preferredSpelling !== undefined) {
      const pitch = notePitchClass(chord.preferredSpelling);
      if (pitch.ok && pitch.value !== chord.root) {
        context.addIssue({
          code: "custom",
          path: ["preferredSpelling"],
          message: "must agree with the chord root",
        });
      }
    }
  });

const IdSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9._:-]+$/u, "must be a safe identifier");

const ProgressionChordSchema = z.strictObject({
  id: IdSchema,
  chord: ChordSpecSchema,
  selectedVoicingId: z.string().trim().min(1).max(160).optional(),
});

const SavedProgressionSchema = z.strictObject({
  id: IdSchema,
  name: z.string().trim().min(1).max(MAX_PROGRESSION_NAME_LENGTH),
  chords: z.array(ProgressionChordSchema).min(1).max(MAX_CHORDS_PER_PROGRESSION),
  settingsSnapshot: AppSettingsSchema,
  updatedAt: z.iso.datetime({ offset: true }),
});

const TrainerSchema = z
  .strictObject({
    attempts: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    correct: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    currentStreak: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    bestStreak: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    updatedAt: z.iso.datetime({ offset: true }),
  })
  .superRefine((trainer, context) => {
    if (trainer.correct > trainer.attempts) {
      context.addIssue({
        code: "custom",
        path: ["correct"],
        message: "must not exceed attempts",
      });
    }
    if (trainer.currentStreak > trainer.attempts) {
      context.addIssue({
        code: "custom",
        path: ["currentStreak"],
        message: "must not exceed attempts",
      });
    }
    if (trainer.bestStreak > trainer.attempts) {
      context.addIssue({
        code: "custom",
        path: ["bestStreak"],
        message: "must not exceed attempts",
      });
    }
    if (trainer.currentStreak > trainer.bestStreak) {
      context.addIssue({
        code: "custom",
        path: ["currentStreak"],
        message: "must not exceed bestStreak",
      });
    }
  });

export const StateEnvelopeSchema = z
  .strictObject({
    app: z.literal("fretarium"),
    schemaVersion: z.literal(1),
    settings: AppSettingsSchema,
    progressions: z.array(SavedProgressionSchema).max(MAX_PROGRESSIONS),
    trainer: TrainerSchema,
  })
  .superRefine((state, context) => {
    const progressionIds = new Set<string>();
    state.progressions.forEach((progression, progressionIndex) => {
      if (progressionIds.has(progression.id)) {
        context.addIssue({
          code: "custom",
          path: ["progressions", progressionIndex, "id"],
          message: "must be unique",
        });
      }
      progressionIds.add(progression.id);

      const chordIds = new Set<string>();
      progression.chords.forEach((chord, chordIndex) => {
        if (chordIds.has(chord.id)) {
          context.addIssue({
            code: "custom",
            path: ["progressions", progressionIndex, "chords", chordIndex, "id"],
            message: "must be unique within the progression",
          });
        }
        chordIds.add(chord.id);
      });
    });
  }) satisfies z.ZodType<StateEnvelopeV1>;

const StateEnvelopeV0Schema = z.strictObject({
  schemaVersion: z.literal(0),
  settings: AppSettingsSchema,
  progressions: z.array(SavedProgressionSchema).max(MAX_PROGRESSIONS),
  trainer: TrainerSchema,
});

const ExportEnvelopeSchema = StateEnvelopeSchema.extend({
  exportedAt: z.iso.datetime({ offset: true }),
});

function issuesFromZod(error: z.ZodError): readonly ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.length === 0 ? "$" : issue.path.join("."),
    message: issue.message,
  }));
}

export function validateStateEnvelope(
  value: unknown,
): ValidationResult<StateEnvelopeV1> {
  const result = StateEnvelopeSchema.safeParse(value);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, errors: issuesFromZod(result.error) };
}

export type MigrationResult =
  | { ok: true; value: StateEnvelopeV1; fromVersion: 0 }
  | { ok: false; errors: readonly ValidationIssue[] };

export function migrateState(value: unknown): MigrationResult {
  const result = StateEnvelopeV0Schema.safeParse(value);

  if (!result.success) {
    return { ok: false, errors: issuesFromZod(result.error) };
  }

  return {
    ok: true,
    fromVersion: 0,
    value: {
      app: "fretarium",
      schemaVersion: 1,
      settings: result.data.settings,
      progressions: result.data.progressions,
      trainer: result.data.trainer,
    },
  };
}

export function parsePersistedState(
  value: unknown,
): ValidationResult<StateEnvelopeV1> & {
  migratedFrom?: 0;
} {
  if (
    typeof value === "object" &&
    value !== null &&
    "schemaVersion" in value &&
    (value as { schemaVersion?: unknown }).schemaVersion === 0
  ) {
    const migrated = migrateState(value);
    return migrated.ok
      ? {
          ok: true,
          value: migrated.value,
          migratedFrom: migrated.fromVersion,
        }
      : migrated;
  }

  return validateStateEnvelope(value);
}

export function validateExportEnvelope(
  value: unknown,
): ValidationResult<z.infer<typeof ExportEnvelopeSchema>> {
  const result = ExportEnvelopeSchema.safeParse(value);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, errors: issuesFromZod(result.error) };
}

import type { ChordSpec, Tuning } from "@/lib/theory";

export interface AppSettings {
  tuning: Tuning;
  capoFret: number;
  handedness: "right" | "left";
  accidentalPreference: "sharp" | "flat";
  theme: "system" | "light" | "dark";
}

export interface ProgressionChord {
  id: string;
  chord: ChordSpec;
  selectedVoicingId?: string | undefined;
}

export interface SavedProgression {
  id: string;
  name: string;
  chords: readonly ProgressionChord[];
  settingsSnapshot: AppSettings;
  updatedAt: string;
}

export interface TrainerStatistics {
  attempts: number;
  correct: number;
  currentStreak: number;
  bestStreak: number;
  updatedAt: string;
}

export interface StateEnvelopeV1 {
  app: "fretarium";
  schemaVersion: 1;
  settings: AppSettings;
  progressions: readonly SavedProgression[];
  trainer: TrainerStatistics;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export type ValidationResult<T> =
  { ok: true; value: T } | { ok: false; errors: readonly ValidationIssue[] };

export type LoadResult =
  | { status: "empty" }
  | { status: "loaded"; data: StateEnvelopeV1 }
  | {
      status: "migrated";
      data: StateEnvelopeV1;
      fromVersion: number;
    }
  | {
      status: "error";
      message: string;
      errors: readonly ValidationIssue[];
      canExportRaw: boolean;
      raw?: string;
    };

export type SaveResult =
  | { status: "saved" }
  | {
      status: "error";
      kind: "blocked" | "conflict" | "denied" | "quota" | "invalid" | "unknown";
      message: string;
      errors?: readonly ValidationIssue[];
    };

export type ImportResult =
  | {
      status: "ready";
      data: StateEnvelopeV1;
      migratedFrom?: 0;
    }
  | {
      status: "error";
      message: string;
      errors: readonly ValidationIssue[];
    };

export type ClearResult =
  | { status: "cleared" }
  | {
      status: "error";
      kind: "denied" | "quota" | "unknown";
      message: string;
    };

import { STANDARD_TUNING } from "@/lib/theory";
import type { AppSettings, StateEnvelopeV1 } from "@/lib/state/types";

const EPOCH = "2026-01-01T00:00:00.000Z";

export const DEFAULT_SETTINGS: AppSettings = Object.freeze({
  tuning: STANDARD_TUNING,
  capoFret: 0,
  handedness: "right",
  accidentalPreference: "sharp",
  theme: "system",
});

export const DEFAULT_STATE: StateEnvelopeV1 = Object.freeze({
  app: "fretarium",
  schemaVersion: 1,
  settings: DEFAULT_SETTINGS,
  progressions: Object.freeze([]),
  trainer: Object.freeze({
    attempts: 0,
    correct: 0,
    currentStreak: 0,
    bestStreak: 0,
    updatedAt: EPOCH,
  }),
});

export function cloneState(state: StateEnvelopeV1 = DEFAULT_STATE): StateEnvelopeV1 {
  return structuredClone(state);
}

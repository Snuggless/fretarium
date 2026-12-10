import type {
  AppSettings,
  SavedProgression,
  StateEnvelopeV1,
  TrainerStatistics,
} from "@/lib/state/types";

export type StateAction =
  | { type: "hydrate"; state: StateEnvelopeV1 }
  | { type: "update-settings"; settings: Partial<AppSettings> }
  | { type: "replace-progressions"; progressions: readonly SavedProgression[] }
  | { type: "upsert-progression"; progression: SavedProgression }
  | { type: "delete-progression"; progressionId: string }
  | { type: "replace-trainer"; trainer: TrainerStatistics }
  | { type: "record-trainer-answer"; correct: boolean; updatedAt: string }
  | { type: "reset-trainer"; updatedAt: string }
  | { type: "reset-all"; state: StateEnvelopeV1 };

export function stateReducer(
  state: StateEnvelopeV1,
  action: StateAction,
): StateEnvelopeV1 {
  switch (action.type) {
    case "hydrate":
    case "reset-all":
      return action.state;

    case "update-settings":
      return {
        ...state,
        settings: { ...state.settings, ...action.settings },
      };

    case "replace-progressions":
      return { ...state, progressions: action.progressions };

    case "upsert-progression": {
      const exists = state.progressions.some(
        (progression) => progression.id === action.progression.id,
      );
      return {
        ...state,
        progressions: exists
          ? state.progressions.map((progression) =>
              progression.id === action.progression.id
                ? action.progression
                : progression,
            )
          : [...state.progressions, action.progression],
      };
    }

    case "delete-progression":
      return {
        ...state,
        progressions: state.progressions.filter(
          (progression) => progression.id !== action.progressionId,
        ),
      };

    case "replace-trainer":
      return { ...state, trainer: action.trainer };

    case "record-trainer-answer": {
      const currentStreak = action.correct ? state.trainer.currentStreak + 1 : 0;
      return {
        ...state,
        trainer: {
          attempts: state.trainer.attempts + 1,
          correct: state.trainer.correct + (action.correct ? 1 : 0),
          currentStreak,
          bestStreak: Math.max(state.trainer.bestStreak, currentStreak),
          updatedAt: action.updatedAt,
        },
      };
    }

    case "reset-trainer":
      return {
        ...state,
        trainer: {
          attempts: 0,
          correct: 0,
          currentStreak: 0,
          bestStreak: 0,
          updatedAt: action.updatedAt,
        },
      };
  }
}

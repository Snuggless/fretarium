import { describe, expect, it } from "vitest";

import { cloneState } from "@/lib/state/defaults";
import { stateReducer } from "@/lib/state/reducer";

describe("trainer state reducer fixtures", () => {
  it("records attempts, correct answers, rates, and streaks atomically", () => {
    const initial = cloneState();
    let state = stateReducer(initial, {
      type: "record-trainer-answer",
      correct: true,
      updatedAt: "2026-12-10T10:00:00.000Z",
    });
    state = stateReducer(state, {
      type: "record-trainer-answer",
      correct: true,
      updatedAt: "2026-12-10T10:01:00.000Z",
    });
    state = stateReducer(state, {
      type: "record-trainer-answer",
      correct: false,
      updatedAt: "2026-12-10T10:02:00.000Z",
    });
    state = stateReducer(state, {
      type: "record-trainer-answer",
      correct: true,
      updatedAt: "2026-12-10T10:03:00.000Z",
    });

    expect(state.trainer).toEqual({
      attempts: 4,
      correct: 3,
      currentStreak: 1,
      bestStreak: 2,
      updatedAt: "2026-12-10T10:03:00.000Z",
    });
    expect(initial.trainer.attempts).toBe(0);
  });

  it("resets only trainer statistics", () => {
    const initial = cloneState();
    initial.settings.capoFret = 4;
    initial.settings.accidentalPreference = "flat";
    initial.trainer = {
      attempts: 8,
      correct: 5,
      currentStreak: 2,
      bestStreak: 4,
      updatedAt: "2026-12-10T10:00:00.000Z",
    };
    initial.progressions = [
      {
        id: "kept-progression",
        name: "Kept progression",
        chords: [
          {
            id: "kept-chord",
            chord: { id: "D-maj", root: 2, quality: "maj" },
          },
        ],
        settingsSnapshot: structuredClone(initial.settings),
        updatedAt: "2026-12-10T10:00:00.000Z",
      },
    ];

    const next = stateReducer(initial, {
      type: "reset-trainer",
      updatedAt: "2026-12-10T11:00:00.000Z",
    });

    expect(next.trainer).toEqual({
      attempts: 0,
      correct: 0,
      currentStreak: 0,
      bestStreak: 0,
      updatedAt: "2026-12-10T11:00:00.000Z",
    });
    expect(next.settings).toBe(initial.settings);
    expect(next.progressions).toBe(initial.progressions);
    expect(next.settings).toMatchObject({
      capoFret: 4,
      accidentalPreference: "flat",
    });
    expect(next.progressions).toHaveLength(1);
  });
});

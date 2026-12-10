import { describe, expect, it } from "vitest";

import { cloneState } from "@/lib/state/defaults";
import { stateReducer } from "@/lib/state/reducer";
import type { SavedProgression } from "@/lib/state/types";

describe("application state reducer", () => {
  it("updates settings without mutating the previous state", () => {
    const state = cloneState();
    const next = stateReducer(state, {
      type: "update-settings",
      settings: { capoFret: 4, handedness: "left" },
    });

    expect(next.settings.capoFret).toBe(4);
    expect(next.settings.handedness).toBe("left");
    expect(state.settings.capoFret).toBe(0);
  });

  it("upserts, reorders, and deletes progression records deterministically", () => {
    const state = cloneState();
    const progression = (id: string): SavedProgression => ({
      id,
      name: id,
      chords: [
        {
          id: `${id}-chord`,
          chord: { id: id.toUpperCase(), root: 0, quality: "maj" },
        },
      ],
      settingsSnapshot: state.settings,
      updatedAt: "2026-12-10T00:00:00.000Z",
    });

    let next = stateReducer(state, {
      type: "upsert-progression",
      progression: progression("one"),
    });
    next = stateReducer(next, {
      type: "upsert-progression",
      progression: progression("two"),
    });
    next = stateReducer(next, {
      type: "replace-progressions",
      progressions: [next.progressions[1]!, next.progressions[0]!],
    });
    expect(next.progressions.map((item) => item.id)).toEqual(["two", "one"]);

    next = stateReducer(next, {
      type: "delete-progression",
      progressionId: "two",
    });
    expect(next.progressions.map((item) => item.id)).toEqual(["one"]);
  });

  it("tracks attempts and streaks atomically", () => {
    const state = cloneState();
    let next = stateReducer(state, {
      type: "record-trainer-answer",
      correct: true,
      updatedAt: "2026-12-10T00:00:01.000Z",
    });
    next = stateReducer(next, {
      type: "record-trainer-answer",
      correct: true,
      updatedAt: "2026-12-10T00:00:02.000Z",
    });
    next = stateReducer(next, {
      type: "record-trainer-answer",
      correct: false,
      updatedAt: "2026-12-10T00:00:03.000Z",
    });

    expect(next.trainer).toMatchObject({
      attempts: 3,
      correct: 2,
      currentStreak: 0,
      bestStreak: 2,
    });
  });

  it("resets trainer counters without changing other data", () => {
    const state = cloneState();
    state.settings.capoFret = 2;
    state.trainer.attempts = 12;

    const next = stateReducer(state, {
      type: "reset-trainer",
      updatedAt: "2026-12-10T00:00:00.000Z",
    });

    expect(next.trainer.attempts).toBe(0);
    expect(next.settings.capoFret).toBe(2);
  });
});

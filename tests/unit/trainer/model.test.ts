import { describe, expect, it } from "vitest";

import {
  accuracyRate,
  buildTrainerPositionPool,
  evaluateTrainerAnswer,
  generateTrainerQuestion,
  getTrainerPitchChoices,
  normalizeTrainerQuizConfig,
  type TrainerQuestion,
  type TrainerQuizConfig,
} from "@/lib/trainer/model";
import { STANDARD_TUNING } from "@/lib/theory";
import { formatTrainerNote } from "@/lib/strings/trainer";

const context = {
  tuning: STANDARD_TUNING,
  capoFret: 0,
  accidentalPreference: "sharp" as const,
};

const baseConfig: TrainerQuizConfig = {
  mode: "find-all-instances",
  stringIndexes: [0, 1, 2, 3, 4, 5],
  startFret: 0,
  endFret: 12,
  accidentalPolicy: "all",
};

function requireQuestion(config: TrainerQuizConfig, seed: number): TrainerQuestion {
  const result = generateTrainerQuestion(config, context, seed);
  if (!result.ok) {
    throw new Error(`Expected a question, received ${result.code}.`);
  }
  return result.value;
}

function findQuestionForPitch(
  config: TrainerQuizConfig,
  pitchClass: number,
): TrainerQuestion {
  for (let seed = 1; seed <= 256; seed += 1) {
    const question = requireQuestion(config, seed);
    if (question.targetPitchClass === pitchClass) {
      return question;
    }
  }
  throw new Error(`No fixture seed produced pitch class ${pitchClass}.`);
}

describe("trainer question model", () => {
  it("generates deterministic questions for the same configuration and seed", () => {
    const first = generateTrainerQuestion(baseConfig, context, 0x1234_5678);
    const second = generateTrainerQuestion(baseConfig, context, 0x1234_5678);

    expect(first).toEqual(second);
    expect(first.ok && first.value.id).toContain("305419896");
  });

  it("clamps the physical range to the capo and fret 24", () => {
    const capoContext = { ...context, capoFret: 5 };
    const config = normalizeTrainerQuizConfig(
      { ...baseConfig, stringIndexes: [0], startFret: 1, endFret: 99 },
      capoContext,
    );
    const pool = buildTrainerPositionPool(config, capoContext);

    expect(config).toMatchObject({ startFret: 5, endFret: 24 });
    expect(pool.ok && pool.value.all[0]?.fret).toBe(5);
    expect(pool.ok && pool.value.all.at(-1)?.fret).toBe(24);
  });

  it("limits natural-policy questions without removing wrong-answer positions", () => {
    const config: TrainerQuizConfig = {
      ...baseConfig,
      accidentalPolicy: "natural",
      stringIndexes: [0],
    };
    const pool = buildTrainerPositionPool(config, context);

    expect(pool.ok).toBe(true);
    if (!pool.ok) {
      return;
    }
    expect(pool.value.all).toHaveLength(13);
    expect(
      pool.value.eligible.every(
        (position) => position.spelling.accidental === "natural",
      ),
    ).toBe(true);
    expect(pool.value.eligible.length).toBeLessThan(pool.value.all.length);
    expect(
      Array.from(
        { length: 32 },
        (_, index) => requireQuestion(config, index + 1).targetSpelling.accidental,
      ).every((accidental) => accidental === "natural"),
    ).toBe(true);
  });

  it("requires every physical A instance in the all-instance fixture", () => {
    const question = findQuestionForPitch(baseConfig, 9);

    expect(question.mode).toBe("find-all-instances");
    expect(question.correctPositionIds).toEqual([
      "0:5",
      "1:0",
      "1:12",
      "2:7",
      "3:2",
      "4:10",
      "5:5",
    ]);
    expect(
      evaluateTrainerAnswer(question, {
        kind: "positions",
        positionIds: question.correctPositionIds,
      }).correct,
    ).toBe(true);
    expect(
      evaluateTrainerAnswer(question, {
        kind: "positions",
        positionIds: question.correctPositionIds.slice(0, -1),
      }).correct,
    ).toBe(false);
    const wrong = question.candidatePositions.find(
      (position) => !question.correctPositionIds.includes(position.id),
    );
    expect(wrong).toBeDefined();
    expect(
      evaluateTrainerAnswer(question, {
        kind: "positions",
        positionIds: [...question.correctPositionIds, wrong?.id ?? ""],
      }).correct,
    ).toBe(false);
  });

  it("accepts any matching position in the single-string mode, but not zero or two", () => {
    const config: TrainerQuizConfig = {
      ...baseConfig,
      mode: "find-note-on-string",
      stringIndexes: [1],
      endFret: 24,
      accidentalPolicy: "natural",
    };
    const question = findQuestionForPitch(config, 9);

    expect(question.mode).toBe("find-note-on-string");
    expect(question.correctPositionIds).toEqual(["1:0", "1:12", "1:24"]);
    for (const positionId of question.correctPositionIds) {
      expect(
        evaluateTrainerAnswer(question, {
          kind: "positions",
          positionIds: [positionId],
        }).correct,
      ).toBe(true);
    }
    expect(
      evaluateTrainerAnswer(question, {
        kind: "positions",
        positionIds: ["1:0", "1:12"],
      }).correct,
    ).toBe(false);
  });

  it("uses the spelling preference for name choices and evaluation", () => {
    const sharpChoices = getTrainerPitchChoices("all", "sharp");
    const flatChoices = getTrainerPitchChoices("all", "flat");
    const question = requireQuestion(
      {
        ...baseConfig,
        mode: "name-highlighted-note",
        accidentalPolicy: "all",
      },
      17,
    );

    expect(
      formatTrainerNote(
        sharpChoices[1]?.spelling ?? { letter: "C", accidental: "natural" },
      ),
    ).toBe("C♯");
    expect(
      formatTrainerNote(
        flatChoices[1]?.spelling ?? { letter: "C", accidental: "natural" },
      ),
    ).toBe("D♭");
    expect(
      evaluateTrainerAnswer(question, {
        kind: "note",
        pitchClass: question.targetPitchClass,
      }).correct,
    ).toBe(true);
    expect(accuracyRate({ attempts: 0, correct: 0 })).toBe(0);
    expect(accuracyRate({ attempts: 3, correct: 2 })).toBe(67);
  });
});

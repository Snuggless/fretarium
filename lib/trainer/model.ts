import {
  noteAtFret,
  spellPitchClass,
  type AccidentalPreference,
  type FretboardNote,
  type Note,
  type PitchClass,
  type Tuning,
} from "@/lib/theory";

export const TRAINER_MODE_IDS = [
  "find-note-on-string",
  "name-highlighted-note",
  "find-all-instances",
] as const;

export type TrainerMode = (typeof TRAINER_MODE_IDS)[number];

export const ACCIDENTAL_POLICY_IDS = ["natural", "all"] as const;

export type TrainerAccidentalPolicy = (typeof ACCIDENTAL_POLICY_IDS)[number];

export interface TrainerQuizConfig {
  readonly mode: TrainerMode;
  readonly stringIndexes: readonly number[];
  readonly startFret: number;
  readonly endFret: number;
  readonly accidentalPolicy: TrainerAccidentalPolicy;
}

export interface TrainerQuizContext {
  readonly tuning: Tuning;
  readonly capoFret: number;
  readonly accidentalPreference: AccidentalPreference;
}

export interface TrainerPosition extends FretboardNote {
  readonly id: string;
}

export interface TrainerPositionPool {
  readonly all: readonly TrainerPosition[];
  readonly eligible: readonly TrainerPosition[];
}

interface TrainerQuestionBase {
  readonly id: string;
  readonly seed: number;
  readonly mode: TrainerMode;
  readonly targetPitchClass: PitchClass;
  readonly targetSpelling: Note;
  readonly candidatePositions: readonly TrainerPosition[];
  readonly correctPositionIds: readonly string[];
}

export interface FindNoteQuestion extends TrainerQuestionBase {
  readonly mode: "find-note-on-string";
  readonly targetStringIndex: number;
}

export interface NameNoteQuestion extends TrainerQuestionBase {
  readonly mode: "name-highlighted-note";
  readonly highlightedPosition: TrainerPosition;
}

export interface FindAllQuestion extends TrainerQuestionBase {
  readonly mode: "find-all-instances";
}

export type TrainerQuestion = FindNoteQuestion | NameNoteQuestion | FindAllQuestion;

export type TrainerModelFailureCode =
  "no-selected-strings" | "no-eligible-positions" | "invalid-theory-context";

export type TrainerModelResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: TrainerModelFailureCode };

export type TrainerAnswer =
  | {
      readonly kind: "positions";
      readonly positionIds: readonly string[];
    }
  | {
      readonly kind: "note";
      readonly pitchClass: PitchClass;
    };

export interface TrainerEvaluation {
  readonly correct: boolean;
  readonly selectedPositionIds: readonly string[];
  readonly correctPositionIds: readonly string[];
  readonly selectedPitchClass: PitchClass | null;
  readonly correctPitchClass: PitchClass | null;
}

export const DEFAULT_TRAINER_SEED = 0x5eed_2026;

const NATURAL_PITCH_CLASSES = Object.freeze([0, 2, 4, 5, 7, 9, 11] as const);
const ALL_PITCH_CLASSES = Object.freeze([
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
] as const);

function clampInteger(value: number, minimum: number, maximum: number): number {
  if (!Number.isFinite(value)) {
    return minimum;
  }
  return Math.min(maximum, Math.max(minimum, Math.trunc(value)));
}

function normalizedSeed(seed: number): number {
  if (!Number.isFinite(seed)) {
    return DEFAULT_TRAINER_SEED;
  }
  return Math.trunc(seed) >>> 0;
}

function randomForSeed(seed: number): () => number {
  let state = normalizedSeed(seed);
  return () => {
    state = (state + 0x6d2b_79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function uniqueIntegers(values: readonly number[]): readonly number[] {
  return Object.freeze([...new Set(values)]);
}

function uniqueStrings(values: readonly string[]): readonly string[] {
  return Object.freeze([...new Set(values)]);
}

function sameSet(expected: readonly string[], selected: readonly string[]): boolean {
  if (expected.length !== selected.length) {
    return false;
  }
  const expectedSet = new Set(expected);
  return selected.every((id) => expectedSet.has(id));
}

export function advanceTrainerSeed(seed: number): number {
  let value = normalizedSeed(seed);
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return value >>> 0;
}

export function normalizeTrainerQuizConfig(
  config: TrainerQuizConfig,
  context: TrainerQuizContext,
): TrainerQuizConfig {
  const maximumStringIndex = Math.max(0, context.tuning.strings.length - 1);
  const stringIndexes = uniqueIntegers(
    config.stringIndexes
      .filter((index) => Number.isInteger(index))
      .map((index) => clampInteger(index, 0, maximumStringIndex)),
  ).toSorted((left, right) => left - right);
  const capoFret = clampInteger(context.capoFret, 0, 24);
  const startFret = clampInteger(config.startFret, capoFret, 24);
  const endFret = clampInteger(config.endFret, startFret, 24);

  return Object.freeze({
    ...config,
    stringIndexes: Object.freeze(stringIndexes),
    startFret,
    endFret,
  });
}

export function buildTrainerPositionPool(
  config: TrainerQuizConfig,
  context: TrainerQuizContext,
): TrainerModelResult<TrainerPositionPool> {
  const normalized = normalizeTrainerQuizConfig(config, context);
  if (normalized.stringIndexes.length === 0) {
    return { ok: false, code: "no-selected-strings" };
  }

  const all: TrainerPosition[] = [];
  for (const stringIndex of normalized.stringIndexes) {
    for (let fret = normalized.startFret; fret <= normalized.endFret; fret += 1) {
      const result = noteAtFret(
        context.tuning,
        stringIndex,
        fret,
        context.capoFret,
        context.accidentalPreference,
      );
      if (!result.ok) {
        return { ok: false, code: "invalid-theory-context" };
      }
      all.push(
        Object.freeze({
          id: `${stringIndex}:${fret}`,
          stringIndex,
          fret,
          pitchClass: result.value.pitchClass,
          spelling: result.value.spelling,
          interval: 0,
          scaleDegree: 1,
          isRoot: false,
        }),
      );
    }
  }

  const frozenAll = Object.freeze(all);
  const eligible = Object.freeze(
    frozenAll.filter(
      (position) =>
        normalized.accidentalPolicy === "all" ||
        position.spelling.accidental === "natural",
    ),
  );

  if (eligible.length === 0) {
    return { ok: false, code: "no-eligible-positions" };
  }

  return {
    ok: true,
    value: Object.freeze({ all: frozenAll, eligible }),
  };
}

function groupEligiblePositions(
  eligible: readonly TrainerPosition[],
): ReadonlyMap<string, readonly TrainerPosition[]> {
  const groups = new Map<string, TrainerPosition[]>();
  for (const position of eligible) {
    const key = `${position.stringIndex}:${position.pitchClass}`;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [position]);
    } else {
      group.push(position);
    }
  }
  return new Map(
    [...groups].map(([key, positions]) => [key, Object.freeze(positions)]),
  );
}

function questionId(
  config: TrainerQuizConfig,
  seed: number,
  mode: TrainerMode,
): string {
  return [
    mode,
    normalizedSeed(seed),
    config.stringIndexes.join(","),
    config.startFret,
    config.endFret,
    config.accidentalPolicy,
  ].join(":");
}

export function generateTrainerQuestion(
  config: TrainerQuizConfig,
  context: TrainerQuizContext,
  seed: number,
): TrainerModelResult<TrainerQuestion> {
  const normalized = normalizeTrainerQuizConfig(config, context);
  const pool = buildTrainerPositionPool(normalized, context);
  if (!pool.ok) {
    return pool;
  }

  const random = randomForSeed(seed);
  const base = {
    id: questionId(normalized, seed, normalized.mode),
    seed: normalizedSeed(seed),
  };

  if (normalized.mode === "name-highlighted-note") {
    const highlighted =
      pool.value.eligible[Math.floor(random() * pool.value.eligible.length)];
    if (highlighted === undefined) {
      return { ok: false, code: "no-eligible-positions" };
    }
    return {
      ok: true,
      value: Object.freeze({
        ...base,
        mode: normalized.mode,
        targetPitchClass: highlighted.pitchClass,
        targetSpelling: highlighted.spelling,
        candidatePositions: Object.freeze([highlighted]),
        correctPositionIds: Object.freeze([highlighted.id]),
        highlightedPosition: highlighted,
      }),
    };
  }

  if (normalized.mode === "find-note-on-string") {
    const groups = [...groupEligiblePositions(pool.value.eligible).values()];
    const correctPositions = groups[Math.floor(random() * groups.length)];
    const target = correctPositions?.[0];
    if (target === undefined || correctPositions === undefined) {
      return { ok: false, code: "no-eligible-positions" };
    }
    const frozenCorrectPositions = Object.freeze([...correctPositions]);
    return {
      ok: true,
      value: Object.freeze({
        ...base,
        mode: normalized.mode,
        targetPitchClass: target.pitchClass,
        targetSpelling: target.spelling,
        targetStringIndex: target.stringIndex,
        candidatePositions: Object.freeze(
          pool.value.all.filter(
            (position) => position.stringIndex === target.stringIndex,
          ),
        ),
        correctPositionIds: Object.freeze(
          frozenCorrectPositions.map((position) => position.id),
        ),
      }),
    };
  }

  const targetPitchClasses = uniqueIntegers(
    pool.value.eligible.map((position) => position.pitchClass),
  ).toSorted((left, right) => left - right);
  const targetPitchClass =
    targetPitchClasses[Math.floor(random() * targetPitchClasses.length)];
  if (targetPitchClass === undefined) {
    return { ok: false, code: "no-eligible-positions" };
  }
  const correctPositions = pool.value.eligible.filter(
    (position) => position.pitchClass === targetPitchClass,
  );
  const target = correctPositions[0];
  if (target === undefined) {
    return { ok: false, code: "no-eligible-positions" };
  }
  return {
    ok: true,
    value: Object.freeze({
      ...base,
      mode: normalized.mode,
      targetPitchClass,
      targetSpelling: target.spelling,
      candidatePositions: pool.value.all,
      correctPositionIds: Object.freeze(
        correctPositions.map((position) => position.id),
      ),
    }),
  };
}

export function getTrainerPitchChoices(
  policy: TrainerAccidentalPolicy,
  preference: AccidentalPreference,
): readonly { readonly pitchClass: PitchClass; readonly spelling: Note }[] {
  const pitchClasses = policy === "natural" ? NATURAL_PITCH_CLASSES : ALL_PITCH_CLASSES;
  return Object.freeze(
    pitchClasses.map((pitchClass) =>
      Object.freeze({
        pitchClass,
        spelling: spellPitchClass(pitchClass, preference),
      }),
    ),
  );
}

export function evaluateTrainerAnswer(
  question: TrainerQuestion,
  answer: TrainerAnswer,
): TrainerEvaluation {
  const correctPositionIds = question.correctPositionIds;

  if (question.mode === "name-highlighted-note") {
    const selectedPitchClass = answer.kind === "note" ? answer.pitchClass : null;
    return {
      correct: selectedPitchClass === question.targetPitchClass,
      selectedPositionIds: [],
      correctPositionIds,
      selectedPitchClass,
      correctPitchClass: question.targetPitchClass,
    };
  }

  const selectedPositionIds =
    answer.kind === "positions" ? uniqueStrings(answer.positionIds) : Object.freeze([]);
  const correct =
    question.mode === "find-note-on-string"
      ? selectedPositionIds.length === 1 &&
        correctPositionIds.includes(selectedPositionIds[0] ?? "")
      : sameSet(correctPositionIds, selectedPositionIds);

  return {
    correct,
    selectedPositionIds,
    correctPositionIds,
    selectedPitchClass: null,
    correctPitchClass: null,
  };
}

export function accuracyRate(statistics: {
  readonly attempts: number;
  readonly correct: number;
}): number {
  if (statistics.attempts <= 0) {
    return 0;
  }
  return Math.round((statistics.correct / statistics.attempts) * 100);
}

export function findTrainerPosition(
  question: TrainerQuestion,
  positionId: string,
): TrainerPosition | undefined {
  return question.candidatePositions.find((position) => position.id === positionId);
}

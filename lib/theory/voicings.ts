import { getChordPitchClasses, getRequiredChordPitchClasses } from "./chords";
import { validateChordSpec } from "./chords";
import { normalizePitchClass } from "./pitch";
import { validateFretboardContext } from "./tuning";
import {
  theoryFailure,
  theorySuccess,
  type Barre,
  type ChordSpec,
  type ChordVoicing,
  type FretboardContext,
  type PitchClass,
  type StringAction,
  type TheoryError,
  type TheoryResult,
  type VoicingConstraints,
  type VoicingDifficulty,
} from "./types";

const MAX_PHYSICAL_FRET = 24;
const MAX_FRET_SPAN = 4;
const MAX_CACHE_ENTRIES = 48;

export const DEFAULT_VOICING_CONSTRAINTS: VoicingConstraints = Object.freeze({
  maxFret: MAX_PHYSICAL_FRET,
  maxFretSpan: MAX_FRET_SPAN,
  maxFingers: 4,
  minimumSoundedStrings: 3,
});

interface CandidateNote {
  readonly kind: "note";
  readonly physicalFret: number;
  readonly pitchClass: PitchClass;
}

interface CandidateMute {
  readonly kind: "muted";
}

type CandidateAction = CandidateMute | CandidateNote;

interface PressedString {
  readonly stringIndex: number;
  readonly physicalFret: number;
}

interface FingeringCandidate {
  readonly strings: readonly StringAction[];
  readonly barre?: Barre;
  readonly fingerCount: number;
  readonly highestFinger: number;
  readonly independentPresses: number;
  readonly tieBreaker: string;
}

export interface FingeringSolution {
  readonly strings: readonly StringAction[];
  readonly barre?: Barre;
  readonly fingersUsed: number;
  readonly independentPresses: number;
}

interface NormalizedConstraints {
  readonly maxFret: number;
  readonly maxFretSpan: number;
  readonly maxFingers: 1 | 2 | 3 | 4;
  readonly minimumSoundedStrings: number;
}

const VOICING_CACHE = new Map<string, readonly ChordVoicing[]>();

export function generateChordVoicings(
  chord: ChordSpec,
  context: FretboardContext,
  constraints: VoicingConstraints = DEFAULT_VOICING_CONSTRAINTS,
): TheoryResult<readonly ChordVoicing[]> {
  const validatedChord = validateChordSpec(chord);
  if (!validatedChord.ok) {
    return validatedChord;
  }
  const validatedContext = validateFretboardContext(context);
  if (!validatedContext.ok) {
    return validatedContext;
  }
  const validatedConstraints = normalizeConstraints(
    constraints,
    validatedContext.value,
  );
  if (!validatedConstraints.ok) {
    return validatedConstraints;
  }

  const chordTones = getChordPitchClasses(validatedChord.value);
  if (!chordTones.ok) {
    return chordTones;
  }
  const requiredTones = getRequiredChordPitchClasses(validatedChord.value);
  if (!requiredTones.ok) {
    return requiredTones;
  }

  const cacheKey = createCacheKey(
    validatedChord.value,
    validatedContext.value,
    validatedConstraints.value,
  );
  const cached = VOICING_CACHE.get(cacheKey);
  if (cached !== undefined) {
    return theorySuccess(cached);
  }

  const chordToneSet = new Set(chordTones.value);
  const uniqueRequiredTones = Object.freeze([...new Set(requiredTones.value)]);
  const fullRequiredMask = (1 << uniqueRequiredTones.length) - 1;
  const requiredToneBits = new Map<PitchClass, number>(
    uniqueRequiredTones.map((tone, index) => [tone, 1 << index]),
  );
  const options = validatedContext.value.tuning.strings.map((openNote) => {
    const notes: CandidateNote[] = [];
    for (
      let fret = validatedContext.value.capoFret;
      fret <= validatedConstraints.value.maxFret;
      fret += 1
    ) {
      const pitchClass = normalizePitchClass(openNote.pitchClass + fret);
      if (chordToneSet.has(pitchClass)) {
        notes.push(Object.freeze({ kind: "note", physicalFret: fret, pitchClass }));
      }
    }
    return Object.freeze([
      Object.freeze({ kind: "muted" } as const),
      ...notes,
    ]) as readonly CandidateAction[];
  });

  const futureCoverage: number[] = new Array(options.length + 1).fill(0);
  for (let index = options.length - 1; index >= 0; index -= 1) {
    let mask = futureCoverage[index + 1] ?? 0;
    for (const action of options[index] ?? []) {
      if (action.kind === "note") {
        mask |= requiredToneBits.get(action.pitchClass) ?? 0;
      }
    }
    futureCoverage[index] = mask;
  }

  const selected: CandidateAction[] = [];
  const fingeringCache = new Map<string, FingeringSolution | undefined>();
  const accepted = new Map<string, ChordVoicing>();

  const search = (
    index: number,
    sounded: number,
    coverage: number,
    lowPressed: number,
    highPressed: number,
  ): void => {
    const remaining = options.length - index;
    if (
      sounded + remaining < validatedConstraints.value.minimumSoundedStrings ||
      (coverage | (futureCoverage[index] ?? 0)) !== fullRequiredMask
    ) {
      return;
    }
    if (index === options.length) {
      if (
        sounded < validatedConstraints.value.minimumSoundedStrings ||
        coverage !== fullRequiredMask
      ) {
        return;
      }
      acceptCandidate(
        selected,
        validatedChord.value,
        validatedContext.value,
        validatedConstraints.value,
        fingeringCache,
        accepted,
      );
      return;
    }

    for (const action of options[index] ?? []) {
      let nextLow = lowPressed;
      let nextHigh = highPressed;
      let nextSounded = sounded;
      let nextCoverage = coverage;
      if (action.kind === "note") {
        nextSounded += 1;
        nextCoverage |= requiredToneBits.get(action.pitchClass) ?? 0;
        if (action.physicalFret > validatedContext.value.capoFret) {
          nextLow = Math.min(nextLow, action.physicalFret);
          nextHigh = Math.max(nextHigh, action.physicalFret);
          if (nextHigh - nextLow > validatedConstraints.value.maxFretSpan) {
            continue;
          }
        }
      }
      selected.push(action);
      search(index + 1, nextSounded, nextCoverage, nextLow, nextHigh);
      selected.pop();
    }
  };

  search(0, 0, 0, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY);

  const voicings = Object.freeze([...accepted.values()].sort(compareVoicings));
  if (voicings.length === 0) {
    return theoryFailure([
      {
        code: "no-result",
        field: "voicings",
        message:
          "No playable voicing satisfies the chord, fret, span, string, and fingering constraints.",
      },
    ]);
  }

  if (VOICING_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldest = VOICING_CACHE.keys().next().value;
    if (oldest !== undefined) {
      VOICING_CACHE.delete(oldest);
    }
  }
  VOICING_CACHE.set(cacheKey, voicings);
  return theorySuccess(voicings);
}

function acceptCandidate(
  candidate: readonly CandidateAction[],
  chord: ChordSpec,
  context: FretboardContext,
  constraints: NormalizedConstraints,
  fingeringCache: Map<string, FingeringSolution | undefined>,
  accepted: Map<string, ChordVoicing>,
): void {
  const shapeKey = candidate
    .map((action) => (action.kind === "muted" ? "x" : action.physicalFret.toString(36)))
    .join(".");
  if (accepted.has(shapeKey)) {
    return;
  }
  let fingering = fingeringCache.get(shapeKey);
  if (!fingeringCache.has(shapeKey)) {
    const rawActions = candidate.map((action) =>
      action.kind === "muted"
        ? Object.freeze({ kind: "muted" as const })
        : Object.freeze({
            kind: "note" as const,
            physicalFret: action.physicalFret,
            finger: 0 as const,
          }),
    );
    fingering =
      solveFingeringInternal(rawActions, context.capoFret, constraints.maxFingers) ??
      undefined;
    fingeringCache.set(shapeKey, fingering);
  }
  if (fingering === undefined) {
    return;
  }

  const soundedActions = candidate
    .map((action, stringIndex) =>
      action.kind === "note"
        ? {
            stringIndex,
            physicalFret: action.physicalFret,
            pitchClass: action.pitchClass,
          }
        : undefined,
    )
    .filter(
      (
        action,
      ): action is {
        stringIndex: number;
        physicalFret: number;
        pitchClass: PitchClass;
      } => action !== undefined,
    );
  if (
    soundedActions.length === 0 ||
    soundedActions.length < constraints.minimumSoundedStrings
  ) {
    return;
  }

  const pressedFrets = soundedActions
    .filter((action) => action.physicalFret > context.capoFret)
    .map((action) => action.physicalFret);
  const soundedFrets = soundedActions.map((action) => action.physicalFret);
  const lowestPressed =
    pressedFrets.length === 0 ? context.capoFret : Math.min(...pressedFrets);
  const highestPressed =
    pressedFrets.length === 0 ? context.capoFret : Math.max(...pressedFrets);
  const highestFret = Math.max(...soundedFrets);
  const lowestFret = Math.min(...soundedFrets);
  const fretSpan = pressedFrets.length === 0 ? 0 : highestPressed - lowestPressed;
  const uniquePitchClasses = Object.freeze(
    [...new Set(soundedActions.map((action) => action.pitchClass))].sort(
      (first, second) => first - second,
    ),
  );
  const soundedPitchClasses = Object.freeze(
    soundedActions.map((action) => action.pitchClass),
  );
  const interiorMutedStrings = countInteriorMuted(candidate);
  const difficulty = calculateDifficulty(
    fingering.independentPresses,
    fingering.barre !== undefined,
    fretSpan,
    interiorMutedStrings,
    highestFret,
  );
  const strings = Object.freeze([...fingering.strings]);
  const openStrings = strings.filter(
    (action) => action.kind === "note" && action.physicalFret === context.capoFret,
  ).length;
  const bassPitchClass = soundedActions[0]?.pitchClass;
  if (bassPitchClass === undefined) {
    return;
  }

  const id = `${chord.id}:${shapeKey}`;
  const result = Object.freeze({
    id,
    chordId: chord.id,
    strings,
    ...(fingering.barre === undefined ? {} : { barre: fingering.barre }),
    baseFret: lowestPressed,
    lowestFret,
    highestFret,
    fretSpan,
    soundedStrings: soundedActions.length,
    openStrings,
    mutedStrings: candidate.length - soundedActions.length,
    pitchClasses: uniquePitchClasses,
    soundedPitchClasses,
    bassPitchClass,
    difficulty,
  });
  accepted.set(shapeKey, result);
}

export function solveChordFingering(
  strings: readonly StringAction[],
  capoFret: number,
  maxFingers: 1 | 2 | 3 | 4 = 4,
): TheoryResult<FingeringSolution> {
  const errors: TheoryError[] = [];
  if (strings.length !== 6) {
    errors.push({
      code: "out-of-range",
      field: "strings",
      message: "A v1 fingering must contain exactly six physical strings.",
    });
  }
  if (!Number.isSafeInteger(capoFret) || capoFret < 0 || capoFret > MAX_PHYSICAL_FRET) {
    errors.push({
      code: "out-of-range",
      field: "capoFret",
      message: "Capo fret must be an integer from 0 through 24.",
    });
  }
  if (![1, 2, 3, 4].includes(maxFingers)) {
    errors.push({
      code: "out-of-range",
      field: "maxFingers",
      message: "Maximum fingers must be an integer from 1 through 4.",
    });
  }
  for (const [index, action] of strings.entries()) {
    if (
      typeof action !== "object" ||
      action === null ||
      (action.kind !== "muted" && action.kind !== "note")
    ) {
      errors.push({
        code: "invalid-input",
        field: `strings[${index}]`,
        message: "String action must be a muted or note action.",
      });
    } else if (
      action.kind === "note" &&
      (!Number.isSafeInteger(action.physicalFret) ||
        action.physicalFret < capoFret ||
        action.physicalFret > MAX_PHYSICAL_FRET)
    ) {
      errors.push({
        code: "out-of-range",
        field: `strings[${index}].physicalFret`,
        message: "Physical string fret must be from the capo through fret 24.",
      });
    }
  }
  if (errors.length > 0) {
    return theoryFailure(errors);
  }

  const solution = solveFingeringInternal(strings, capoFret, maxFingers);
  return solution === undefined
    ? theoryFailure([
        {
          code: "no-result",
          field: "fingering",
          message:
            "No monotonic or valid contiguous-barre fingering satisfies the finger limit.",
        },
      ])
    : theorySuccess(solution);
}

function solveFingeringInternal(
  strings: readonly StringAction[],
  capoFret: number,
  maxFingers: 1 | 2 | 3 | 4,
): FingeringSolution | undefined {
  const presses = strings
    .map((action, stringIndex) =>
      action.kind === "note" && action.physicalFret > capoFret
        ? {
            stringIndex,
            physicalFret: action.physicalFret,
          }
        : undefined,
    )
    .filter((press): press is PressedString => press !== undefined);
  const candidates: FingeringCandidate[] = [];

  if (presses.length <= maxFingers) {
    const byFret = sortPressedStrings(presses);
    const fingerByString = new Map(
      byFret.map((press, index) => [press.stringIndex, (index + 1) as 1 | 2 | 3 | 4]),
    );
    candidates.push({
      strings: applyFingerAssignments(strings, fingerByString, undefined),
      fingerCount: presses.length,
      highestFinger: presses.length,
      independentPresses: presses.length,
      tieBreaker: "no-barre",
    });
  }

  const minimumPressedFret = Math.min(...presses.map((press) => press.physicalFret));
  const pressedRuns = contiguousRuns(presses.map((press) => press.stringIndex));
  for (const run of pressedRuns) {
    if (run.length < 2) {
      continue;
    }
    for (let start = 0; start < run.length - 1; start += 1) {
      for (let end = start + 1; end < run.length; end += 1) {
        const from = run[start];
        const to = run[end];
        if (from === undefined || to === undefined) {
          continue;
        }
        const minimumFretsInRange = presses.filter(
          (press) =>
            press.physicalFret === minimumPressedFret &&
            press.stringIndex >= from &&
            press.stringIndex <= to,
        );
        if (minimumFretsInRange.length < 2) {
          continue;
        }
        const barring = new Set(minimumFretsInRange.map((press) => press.stringIndex));
        const remaining = presses.filter((press) => !barring.has(press.stringIndex));
        const fingerCount = 1 + remaining.length;
        if (fingerCount > maxFingers) {
          continue;
        }
        const fingerByString = new Map<number, 1 | 2 | 3 | 4>(
          [...barring].map((stringIndex) => [stringIndex, 1]),
        );
        for (const [position, press] of sortPressedStrings(remaining).entries()) {
          fingerByString.set(press.stringIndex, (position + 2) as 2 | 3 | 4);
        }
        const barre = Object.freeze({
          fret: minimumPressedFret,
          fromPhysicalString: from,
          toPhysicalString: to,
          finger: 1 as const,
        });
        candidates.push({
          strings: applyFingerAssignments(strings, fingerByString, barre),
          barre,
          fingerCount,
          highestFinger: remaining.length + 1,
          independentPresses: remaining.length,
          tieBreaker: `barre:${minimumPressedFret}:${from}:${to}`,
        });
      }
    }
  }

  candidates.sort(
    (first, second) =>
      first.fingerCount - second.fingerCount ||
      first.highestFinger - second.highestFinger ||
      first.tieBreaker.localeCompare(second.tieBreaker),
  );
  const winner = candidates[0];
  if (winner === undefined) {
    return undefined;
  }
  return Object.freeze({
    strings: winner.strings,
    ...(winner.barre === undefined ? {} : { barre: winner.barre }),
    fingersUsed: winner.fingerCount,
    independentPresses: winner.independentPresses,
  });
}

function applyFingerAssignments(
  strings: readonly StringAction[],
  fingerByString: ReadonlyMap<number, 1 | 2 | 3 | 4>,
  barre: Barre | undefined,
): readonly StringAction[] {
  void barre;
  return Object.freeze(
    strings.map((action, index) =>
      action.kind === "muted"
        ? Object.freeze({ kind: "muted" as const })
        : Object.freeze({
            kind: "note" as const,
            physicalFret: action.physicalFret,
            finger: fingerByString.get(index) ?? 0,
          }),
    ),
  );
}

function sortPressedStrings(
  presses: readonly PressedString[],
): readonly PressedString[] {
  return [...presses].sort(
    (first, second) =>
      first.physicalFret - second.physicalFret ||
      first.stringIndex - second.stringIndex,
  );
}

function contiguousRuns(
  sortedValues: readonly number[],
): readonly (readonly number[])[] {
  const runs: number[][] = [];
  let current: number[] = [];
  for (const value of sortedValues) {
    const previous = current.at(-1);
    if (previous === undefined || value === previous + 1) {
      current.push(value);
    } else {
      runs.push(current);
      current = [value];
    }
  }
  if (current.length > 0) {
    runs.push(current);
  }
  return runs;
}

function calculateDifficulty(
  independentPresses: number,
  hasBarre: boolean,
  fretSpan: number,
  interiorMutedStrings: number,
  highestFret: number,
): VoicingDifficulty {
  const fingerPoints = independentPresses * 2;
  const spanPoints = Math.max(0, fretSpan);
  const barrePoints = hasBarre ? 4 : 0;
  const mutePoints = interiorMutedStrings * 2;
  const neckPoints = Math.floor(Math.max(0, highestFret - 7) / 3);
  const score = fingerPoints + spanPoints + barrePoints + mutePoints + neckPoints;
  const reasons = Object.freeze(
    [
      `${independentPresses} independent finger${independentPresses === 1 ? "" : "s"}: ${fingerPoints}`,
      `fretted span beyond one fret: ${spanPoints}`,
      hasBarre ? "barre: 4" : undefined,
      interiorMutedStrings > 0 ? `interior muted strings: ${mutePoints}` : undefined,
      neckPoints > 0 ? `neck position: ${neckPoints}` : undefined,
    ].filter((reason): reason is string => reason !== undefined),
  );
  return Object.freeze({
    score,
    level: score <= 8 ? "easy" : score <= 14 ? "medium" : "hard",
    reasons,
  });
}

function countInteriorMuted(actions: readonly CandidateAction[]): number {
  const sounded = actions
    .map((action, index) => (action.kind === "note" ? index : undefined))
    .filter((index): index is number => index !== undefined);
  const first = sounded[0];
  const last = sounded.at(-1);
  if (first === undefined || last === undefined) {
    return 0;
  }
  return actions.slice(first + 1, last).filter((action) => action.kind === "muted")
    .length;
}

function normalizeConstraints(
  input: VoicingConstraints,
  context: FretboardContext,
): TheoryResult<NormalizedConstraints> {
  if (typeof input !== "object" || input === null) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "constraints",
        message: "Voicing constraints must be an object.",
      },
    ]);
  }
  const errors: TheoryError[] = [];
  if (
    !Number.isSafeInteger(input.maxFret) ||
    input.maxFret < 0 ||
    input.maxFret > MAX_PHYSICAL_FRET
  ) {
    errors.push({
      code: "out-of-range",
      field: "constraints.maxFret",
      message: "Voicing maximum fret must be an integer from 0 through 24.",
    });
  } else if (input.maxFret < context.capoFret) {
    errors.push({
      code: "out-of-range",
      field: "constraints.maxFret",
      message: "Voicing maximum fret cannot be below the capo fret.",
    });
  }
  if (
    !Number.isSafeInteger(input.maxFretSpan) ||
    input.maxFretSpan < 0 ||
    input.maxFretSpan > MAX_FRET_SPAN
  ) {
    errors.push({
      code: "out-of-range",
      field: "constraints.maxFretSpan",
      message: "Voicing fret span must be an integer from 0 through 4.",
    });
  }
  if (![1, 2, 3, 4].includes(input.maxFingers)) {
    errors.push({
      code: "out-of-range",
      field: "constraints.maxFingers",
      message: "Maximum fingers must be an integer from 1 through 4.",
    });
  }
  if (
    !Number.isSafeInteger(input.minimumSoundedStrings) ||
    input.minimumSoundedStrings < 3 ||
    input.minimumSoundedStrings > 6
  ) {
    errors.push({
      code: "out-of-range",
      field: "constraints.minimumSoundedStrings",
      message: "Minimum sounded strings must be an integer from 3 through 6.",
    });
  }
  if (errors.length > 0) {
    return theoryFailure(errors);
  }
  return theorySuccess(
    Object.freeze({
      maxFret: Math.min(input.maxFret, context.maxFret),
      maxFretSpan: input.maxFretSpan,
      maxFingers: input.maxFingers,
      minimumSoundedStrings: input.minimumSoundedStrings,
    }),
  );
}

function createCacheKey(
  chord: ChordSpec,
  context: FretboardContext,
  constraints: NormalizedConstraints,
): string {
  return [
    chord.id,
    chord.root,
    chord.quality,
    context.tuning.id,
    context.tuning.strings.map((note) => `${note.pitchClass}:${note.octave}`).join(","),
    context.capoFret,
    constraints.maxFret,
    constraints.maxFretSpan,
    constraints.maxFingers,
    constraints.minimumSoundedStrings,
  ].join("|");
}

function compareVoicings(first: ChordVoicing, second: ChordVoicing): number {
  const firstTuple = first.strings
    .map((action) => (action.kind === "muted" ? "x" : action.physicalFret.toString(36)))
    .join(".");
  const secondTuple = second.strings
    .map((action) => (action.kind === "muted" ? "x" : action.physicalFret.toString(36)))
    .join(".");
  return (
    first.difficulty.score - second.difficulty.score ||
    first.baseFret - second.baseFret ||
    firstTuple.localeCompare(secondTuple)
  );
}

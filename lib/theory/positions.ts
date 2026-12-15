import { isPitchClass, normalizePitchClass } from "./pitch";
import {
  generateWholeNeckNotes,
  getScaleDefinition,
  validateScaleDefinition,
} from "./scales";
import { STANDARD_TUNING, validateFretboardContext } from "./tuning";
import {
  theoryFailure,
  theorySuccess,
  type CagedShape,
  type FretboardContext,
  type FretboardNote,
  type PitchClass,
  type ScaleDefinition,
  type ScalePosition,
  type ScalePositionSystem,
  type TheoryResult,
} from "./types";

const DEGREE_POSITION_FRETS = 5;
const THREE_NPS_NOTES_PER_STRING = 3;
const MAJOR_INTERVALS = Object.freeze([0, 2, 4, 5, 7, 9, 11] as const);

interface BoxWindow {
  readonly startOffset: number;
  readonly fretCount: 4 | 5;
}

interface CagedWindow extends BoxWindow {
  readonly shape: CagedShape;
  readonly stringOffsets: readonly (readonly number[])[];
}

const FIVE_BOX_WINDOWS: Readonly<Record<string, readonly BoxWindow[]>> = Object.freeze({
  "major-pentatonic": Object.freeze([
    Object.freeze({ startOffset: -1, fretCount: 4 }),
    Object.freeze({ startOffset: 1, fretCount: 5 }),
    Object.freeze({ startOffset: 4, fretCount: 4 }),
    Object.freeze({ startOffset: 6, fretCount: 4 }),
    Object.freeze({ startOffset: 9, fretCount: 4 }),
  ] as const satisfies readonly BoxWindow[]),
  "minor-pentatonic": Object.freeze([
    Object.freeze({ startOffset: 0, fretCount: 4 }),
    Object.freeze({ startOffset: 2, fretCount: 4 }),
    Object.freeze({ startOffset: 4, fretCount: 5 }),
    Object.freeze({ startOffset: 7, fretCount: 4 }),
    Object.freeze({ startOffset: 9, fretCount: 4 }),
  ] as const satisfies readonly BoxWindow[]),
});

const CAGED_WINDOWS = Object.freeze([
  Object.freeze({
    shape: "C",
    startOffset: -1,
    fretCount: 4,
    stringOffsets: Object.freeze([
      Object.freeze([-1, 0, 2]),
      Object.freeze([-1, 0, 2]),
      Object.freeze([-1, 1, 2]),
      Object.freeze([-1, 1, 2]),
      Object.freeze([0, 2]),
      Object.freeze([-1, 0, 2]),
    ]),
  }),
  Object.freeze({
    shape: "A",
    startOffset: 2,
    fretCount: 5,
    stringOffsets: Object.freeze([
      Object.freeze([2, 4, 5]),
      Object.freeze([2, 4, 6]),
      Object.freeze([2, 4, 6]),
      Object.freeze([2, 4]),
      Object.freeze([2, 4, 5]),
      Object.freeze([2, 4, 5]),
    ]),
  }),
  Object.freeze({
    shape: "G",
    startOffset: 4,
    fretCount: 4,
    stringOffsets: Object.freeze([
      Object.freeze([4, 5, 7]),
      Object.freeze([4, 6, 7]),
      Object.freeze([4, 6, 7]),
      Object.freeze([4, 6]),
      Object.freeze([4, 5, 7]),
      Object.freeze([4, 5, 7]),
    ]),
  }),
  Object.freeze({
    shape: "E",
    startOffset: 6,
    fretCount: 5,
    stringOffsets: Object.freeze([
      Object.freeze([7, 9]),
      Object.freeze([6, 7, 9]),
      Object.freeze([6, 7, 9]),
      Object.freeze([6, 8, 9]),
      Object.freeze([7, 9, 10]),
      Object.freeze([7, 9]),
    ]),
  }),
  Object.freeze({
    shape: "D",
    startOffset: 8,
    fretCount: 5,
    stringOffsets: Object.freeze([
      Object.freeze([9, 11, 12]),
      Object.freeze([9, 11, 12]),
      Object.freeze([9, 11]),
      Object.freeze([8, 9, 11]),
      Object.freeze([9, 10, 12]),
      Object.freeze([9, 11, 12]),
    ]),
  }),
] as const satisfies readonly CagedWindow[]);

export function getScalePositionSystems(
  scale: ScaleDefinition,
): readonly ScalePositionSystem[] {
  if (scale.positionSystem === "five-box") {
    return Object.freeze(["five-box"] as const);
  }
  const degreeSystems: ScalePositionSystem[] = [scale.positionSystem];
  if (scale.intervals.length === 7) {
    if (scale.modeDegreeIndex !== undefined) {
      if (!degreeSystems.includes("caged")) {
        degreeSystems.unshift("caged");
      }
      if (!degreeSystems.includes("3nps")) {
        degreeSystems.push("3nps");
      }
    } else if (!degreeSystems.includes("3nps")) {
      degreeSystems.unshift("3nps");
    }
  }
  return Object.freeze([...new Set(degreeSystems)]);
}

export function generateScalePositions(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
  requestedSystem = scale.positionSystem,
): TheoryResult<readonly ScalePosition[]> {
  const validatedScale = validateScaleDefinition(scale);
  if (!validatedScale.ok) {
    return validatedScale;
  }
  if (!isPitchClass(root)) {
    return theoryFailure([
      {
        code: "out-of-range",
        field: "scale.root",
        message: "Scale root must be an integer from 0 through 11.",
      },
    ]);
  }
  const validatedContext = validateFretboardContext(context);
  if (!validatedContext.ok) {
    return validatedContext;
  }
  if (!getScalePositionSystems(validatedScale.value).includes(requestedSystem)) {
    return unsupportedSystemFailure(validatedScale.value, requestedSystem);
  }
  if (
    requestedSystem === "five-box" ||
    requestedSystem === "degree-per-position" ||
    requestedSystem === "caged"
  ) {
    const lowString = validatedContext.value.tuning.strings[0];
    if (lowString === undefined) {
      return missingLowStringFailure();
    }
    if (
      findAnchorInCycle(lowString.pitchClass, root, validatedContext.value.capoFret) >
      validatedContext.value.maxFret
    ) {
      return noRootAnchorFailure();
    }
  }

  const allNotes = generateWholeNeckNotes(
    validatedScale.value,
    root,
    validatedContext.value,
  );
  if (!allNotes.ok) {
    return allNotes;
  }

  if (requestedSystem === "five-box") {
    return generateFiveBoxPositions(
      validatedScale.value,
      root,
      validatedContext.value,
      allNotes.value,
    );
  }
  if (requestedSystem === "3nps") {
    return generateThreeNotesPerStringPositions(
      validatedScale.value,
      root,
      validatedContext.value,
      allNotes.value,
    );
  }
  if (requestedSystem === "caged") {
    return generateCagedPositions(
      validatedScale.value,
      root,
      validatedContext.value,
      allNotes.value,
    );
  }
  return generateDegreeWindowPositions(
    validatedScale.value,
    root,
    validatedContext.value,
    allNotes.value,
  );
}

export function getScalePosition(
  scale: ScaleDefinition,
  root: PitchClass,
  positionNumber: number,
  context: FretboardContext,
  requestedSystem = scale.positionSystem,
): TheoryResult<ScalePosition> {
  const positions = generateScalePositions(scale, root, context, requestedSystem);
  if (!positions.ok) {
    return positions;
  }
  const position = positions.value.find(
    (candidate) => candidate.number === positionNumber,
  );
  return position === undefined
    ? theoryFailure([
        {
          code: "out-of-range",
          field: "position",
          message: `Requested position is unavailable. Playable patterns: ${positions.value.map((candidate) => candidate.number).join(", ")}.`,
        },
      ])
    : theorySuccess(position);
}

function generateFiveBoxPositions(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
  allNotes: readonly FretboardNote[],
): TheoryResult<readonly ScalePosition[]> {
  const lowString = context.tuning.strings[0];
  if (lowString === undefined) {
    return missingLowStringFailure();
  }
  const firstRootFret = findAnchorInCycle(lowString.pitchClass, root, context.capoFret);
  if (firstRootFret > context.maxFret) {
    return noRootAnchorFailure();
  }
  const anchors = getFiveBoxAnchors(scale);
  if (!anchors.ok) {
    return anchors;
  }

  const positions: ScalePosition[] = [];
  for (const [numberIndex, interval] of anchors.value.intervals.entries()) {
    const window = anchors.value.windows[numberIndex];
    if (window === undefined) {
      continue;
    }
    const anchorFret = firstRootFret + interval;
    const requestedStartFret = firstRootFret + window.startOffset;
    const requestedEndFret = requestedStartFret + window.fretCount - 1;
    const startFret = Math.max(requestedStartFret, context.capoFret);
    const endFret = Math.min(requestedEndFret, context.maxFret);
    if (startFret > endFret) {
      continue;
    }
    const degreeIndex =
      scale.intervals.indexOf(interval) >= 0
        ? scale.intervals.indexOf(interval)
        : numberIndex;
    positions.push(
      createPosition(scale, root, context, {
        number: numberIndex + 1,
        system: "five-box",
        patternId: String(numberIndex + 1),
        startFret,
        endFret,
        requestedStartFret,
        requestedEndFret,
        anchorStringIndex: 0,
        anchorFret,
        anchorDegreeIndex: degreeIndex,
        notes: allNotes.filter(
          (note) => note.fret >= startFret && note.fret <= endFret,
        ),
      }),
    );
  }
  return finishPositions(positions);
}

function generateDegreeWindowPositions(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
  allNotes: readonly FretboardNote[],
): TheoryResult<readonly ScalePosition[]> {
  const lowString = context.tuning.strings[0];
  if (lowString === undefined) {
    return missingLowStringFailure();
  }
  const firstRootFret = findAnchorInCycle(lowString.pitchClass, root, context.capoFret);
  if (firstRootFret > context.maxFret) {
    return noRootAnchorFailure();
  }

  const positions = scale.intervals.map((interval, numberIndex) => {
    const anchorFret = firstRootFret + interval;
    const requestedStartFret = anchorFret;
    const requestedEndFret = requestedStartFret + DEGREE_POSITION_FRETS - 1;
    const startFret = Math.min(requestedStartFret, context.maxFret);
    const endFret = Math.min(requestedEndFret, context.maxFret);
    return createPosition(scale, root, context, {
      number: numberIndex + 1,
      system: "degree-per-position",
      patternId: String(numberIndex + 1),
      startFret,
      endFret,
      requestedStartFret,
      requestedEndFret,
      anchorStringIndex: 0,
      anchorFret,
      anchorDegreeIndex: numberIndex,
      notes: allNotes.filter((note) => note.fret >= anchorFret && note.fret <= endFret),
    });
  });
  return theorySuccess(Object.freeze(positions));
}

function generateThreeNotesPerStringPositions(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
  allNotes: readonly FretboardNote[],
): TheoryResult<readonly ScalePosition[]> {
  if (scale.intervals.length !== 7) {
    return unsupportedSystemFailure(scale, "3nps");
  }
  const lowString = context.tuning.strings[0];
  if (lowString === undefined) {
    return missingLowStringFailure();
  }
  const firstRootFret = findAnchorInCycle(lowString.pitchClass, root, context.capoFret);
  const positions: ScalePosition[] = [];
  for (let degreeIndex = 0; degreeIndex < 7; degreeIndex += 1) {
    const interval = scale.intervals[degreeIndex] ?? 0;
    const anchorFret = wrapFretIntoCycle(firstRootFret + interval, context.capoFret);
    const notes = selectThreeNotesPerString(allNotes, degreeIndex, anchorFret);
    if (notes === undefined || notes.length === 0) {
      continue;
    }
    const startFret = Math.min(...notes.map((note) => note.fret));
    const endFret = Math.max(...notes.map((note) => note.fret));
    const number = degreeIndex + 1;
    positions.push(
      createPosition(scale, root, context, {
        number,
        system: "3nps",
        patternId: String(number),
        startFret,
        endFret,
        requestedStartFret: startFret,
        requestedEndFret: endFret,
        anchorStringIndex: 0,
        anchorFret,
        anchorDegreeIndex: degreeIndex,
        notes,
      }),
    );
  }
  return finishPositions(positions);
}

function selectThreeNotesPerString(
  allNotes: readonly FretboardNote[],
  startDegreeIndex: number,
  anchorFret: number,
): readonly FretboardNote[] | undefined {
  const selected: FretboardNote[] = [];
  let referenceFret = anchorFret;
  for (let stringIndex = 0; stringIndex < 6; stringIndex += 1) {
    const degreeStart =
      (startDegreeIndex + stringIndex * THREE_NPS_NOTES_PER_STRING) % 7;
    const degreeIndexes = [
      degreeStart,
      (degreeStart + 1) % 7,
      (degreeStart + 2) % 7,
    ] as const;
    const candidates = degreeIndexes.map((degreeIndex) =>
      allNotes.filter(
        (note) =>
          note.stringIndex === stringIndex && note.scaleDegree === degreeIndex + 1,
      ),
    );
    const sequence = selectBestSequence(
      candidates,
      referenceFret,
      stringIndex === 0 ? anchorFret : undefined,
    );
    if (sequence === undefined) {
      return undefined;
    }
    selected.push(...sequence);
    referenceFret = Math.round(
      (referenceFret * 2 + (sequence[0]?.fret ?? referenceFret)) / 3,
    );
  }
  return Object.freeze(selected);
}

function selectBestSequence(
  candidates: readonly (readonly FretboardNote[])[],
  referenceFret: number,
  exactFirstFret?: number,
): readonly FretboardNote[] | undefined {
  const firstCandidates = candidates[0] ?? [];
  const secondCandidates = candidates[1] ?? [];
  const thirdCandidates = candidates[2] ?? [];
  let best:
    { readonly notes: readonly FretboardNote[]; readonly score: number } | undefined;
  for (const first of firstCandidates) {
    if (exactFirstFret !== undefined && first.fret !== exactFirstFret) {
      continue;
    }
    for (const second of secondCandidates) {
      if (second.fret <= first.fret) {
        continue;
      }
      for (const third of thirdCandidates) {
        if (third.fret <= second.fret || third.fret - first.fret > 5) {
          continue;
        }
        const score =
          Math.abs(first.fret - referenceFret) * 100 +
          (third.fret - first.fret) * 10 +
          Math.abs(second.fret - referenceFret);
        if (best === undefined || score < best.score) {
          best = {
            notes: Object.freeze([first, second, third]),
            score,
          };
        }
      }
    }
  }
  return best?.notes;
}

function generateCagedPositions(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
  allNotes: readonly FretboardNote[],
): TheoryResult<readonly ScalePosition[]> {
  if (scale.modeDegreeIndex === undefined || !isStandardTuning(context)) {
    return theoryFailure([
      {
        code: "unsupported-combination",
        field: "scale.positionSystem",
        message: "CAGED patterns require a major-scale family in standard tuning.",
      },
    ]);
  }
  const lowString = context.tuning.strings[0];
  if (lowString === undefined) {
    return missingLowStringFailure();
  }
  const anchorFret = findAnchorInCycle(lowString.pitchClass, root, context.capoFret);
  const positions: ScalePosition[] = [];
  for (const [index, window] of CAGED_WINDOWS.entries()) {
    const requestedStartFret = anchorFret + window.startOffset;
    const requestedEndFret = requestedStartFret + window.fretCount - 1;
    const startFret = Math.max(requestedStartFret, context.capoFret);
    const endFret = Math.min(requestedEndFret, context.maxFret);
    if (startFret > endFret || anchorFret > context.maxFret) {
      continue;
    }
    const selectedFrets = new Set(
      window.stringOffsets.flatMap((offsets, stringIndex) =>
        offsets
          .map((offset) => anchorFret + offset)
          .filter((fret) => fret >= startFret && fret <= endFret)
          .map((fret) => `${stringIndex}:${fret}`),
      ),
    );
    const notes = Object.freeze(
      allNotes.filter((note) => selectedFrets.has(`${note.stringIndex}:${note.fret}`)),
    );
    if (notes.length === 0) {
      continue;
    }
    positions.push(
      createPosition(scale, root, context, {
        number: index + 1,
        system: "caged",
        patternId: window.shape,
        startFret,
        endFret,
        requestedStartFret,
        requestedEndFret,
        anchorStringIndex: 0,
        anchorFret,
        anchorDegreeIndex: 0,
        notes,
      }),
    );
  }
  return finishPositions(positions);
}

interface PositionDraft {
  readonly number: number;
  readonly system: ScalePositionSystem;
  readonly patternId: string;
  readonly startFret: number;
  readonly endFret: number;
  readonly requestedStartFret: number;
  readonly requestedEndFret: number;
  readonly anchorStringIndex: number;
  readonly anchorFret: number;
  readonly anchorDegreeIndex: number;
  readonly notes: readonly FretboardNote[];
}

function createPosition(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
  draft: PositionDraft,
): ScalePosition {
  const interval = scale.intervals[draft.anchorDegreeIndex] ?? 0;
  const handPositionFret =
    draft.system === "3nps"
      ? (draft.notes
          .filter((note) => note.stringIndex === 0)
          .map((note) => note.fret)
          .reduce<number | undefined>(
            (lowest, fret) => (lowest === undefined || fret < lowest ? fret : lowest),
            undefined,
          ) ?? draft.startFret)
      : draft.startFret;
  const upperStringStarts = [4, 5]
    .map((stringIndex) => {
      const frets = draft.notes
        .filter((note) => note.stringIndex === stringIndex)
        .map((note) => note.fret);
      return frets.length === 0 ? undefined : Math.min(...frets);
    })
    .filter((fret): fret is number => fret !== undefined);
  const upperStringShiftFret =
    draft.system === "3nps" &&
    upperStringStarts.length === 2 &&
    upperStringStarts[0] === upperStringStarts[1] &&
    upperStringStarts[0] !== handPositionFret
      ? upperStringStarts[0]
      : undefined;
  return Object.freeze({
    id: `${scale.id}:${root}:${draft.system}:${draft.patternId}`,
    ...draft,
    clipped:
      draft.requestedStartFret < draft.startFret ||
      draft.requestedEndFret > draft.endFret ||
      draft.anchorFret > context.maxFret,
    anchorPitchClass: normalizePitchClass(root + interval),
    handPositionFret,
    ...(upperStringShiftFret === undefined ? {} : { upperStringShiftFret }),
    ...(scale.modeDegreeIndex === undefined
      ? {}
      : {
          modalContext: Object.freeze({
            modeDegree: scale.modeDegreeIndex + 1,
            parentMajorRoot: normalizePitchClass(
              root - MAJOR_INTERVALS[scale.modeDegreeIndex],
            ),
            ...(draft.system === "3nps" || draft.system === "degree-per-position"
              ? {
                  parentPositionNumber:
                    ((draft.number - 1 + scale.modeDegreeIndex) % 7) + 1,
                }
              : {}),
          }),
        }),
    notes: Object.freeze([...draft.notes]),
  });
}

function finishPositions(
  positions: readonly ScalePosition[],
): TheoryResult<readonly ScalePosition[]> {
  return positions.length === 0
    ? theoryFailure([
        {
          code: "no-result",
          field: "scale.positions",
          message: "No scale pattern is playable in the configured neck range.",
        },
      ])
    : theorySuccess(Object.freeze([...positions]));
}

function findAnchorInCycle(
  openPitchClass: PitchClass,
  root: PitchClass,
  capoFret: number,
): number {
  const first = normalizePitchClass(root - openPitchClass);
  return capoFret + normalizePitchClass(first - capoFret);
}

function wrapFretIntoCycle(fret: number, capoFret: number): number {
  return capoFret + normalizePitchClass(fret - capoFret);
}

function isStandardTuning(context: FretboardContext): boolean {
  return (
    context.tuning.strings.length === STANDARD_TUNING.strings.length &&
    context.tuning.strings.every((string, index) => {
      const standard = STANDARD_TUNING.strings[index];
      return (
        standard !== undefined &&
        string.pitchClass === standard.pitchClass &&
        string.octave === standard.octave
      );
    })
  );
}

function missingLowStringFailure(): TheoryResult<readonly ScalePosition[]> {
  return theoryFailure([
    {
      code: "invalid-input",
      field: "tuning.strings[0]",
      message: "Physical low string is missing.",
    },
  ]);
}

function noRootAnchorFailure(): TheoryResult<readonly ScalePosition[]> {
  return theoryFailure([
    {
      code: "no-result",
      field: "scale.positions",
      message:
        "No low-string root anchor at or above the capo is playable in the configured neck range.",
    },
  ]);
}

function unsupportedSystemFailure(
  scale: ScaleDefinition,
  system: ScalePositionSystem,
): TheoryResult<readonly ScalePosition[]> {
  return theoryFailure([
    {
      code: "unsupported-definition",
      field: "scale.positionSystem",
      message: `${system} is not supported for ${scale.id}.`,
    },
  ]);
}

interface FiveBoxAnchors {
  readonly intervals: readonly number[];
  readonly windows: readonly BoxWindow[];
}

function getFiveBoxAnchors(scale: ScaleDefinition): TheoryResult<FiveBoxAnchors> {
  if (scale.parentPentatonicId === undefined) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "scale.parentPentatonicId",
        message: "Five-box scale must identify its parent pentatonic.",
      },
    ]);
  }
  const parent = getScaleDefinition(scale.parentPentatonicId);
  if (!parent.ok) {
    return parent;
  }
  if (
    parent.value.positionSystem !== "five-box" ||
    parent.value.intervals.length !== 5
  ) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "scale.parentPentatonicId",
        message: "Five-box parent must be a five-note pentatonic scale.",
      },
    ]);
  }
  const windows = FIVE_BOX_WINDOWS[parent.value.id];
  if (windows === undefined) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "scale.parentPentatonicId",
        message: "Five-box parent must have an authored position mapping.",
      },
    ]);
  }
  return theorySuccess(
    Object.freeze({
      intervals: parent.value.intervals,
      windows,
    }),
  );
}

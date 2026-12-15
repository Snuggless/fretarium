import { isPitchClass, normalizePitchClass } from "./pitch";
import {
  generateWholeNeckNotes,
  getScaleDefinition,
  validateScaleDefinition,
} from "./scales";
import { validateFretboardContext } from "./tuning";
import {
  theoryFailure,
  theorySuccess,
  type FretboardContext,
  type PitchClass,
  type ScaleDefinition,
  type ScalePosition,
  type TheoryResult,
} from "./types";

const DEGREE_POSITION_FRETS = 5;

interface FiveBoxWindow {
  readonly startOffset: number;
  readonly fretCount: 4 | 5;
}

const FIVE_BOX_WINDOWS: Readonly<Record<string, readonly FiveBoxWindow[]>> =
  Object.freeze({
    "major-pentatonic": Object.freeze([
      Object.freeze({ startOffset: -1, fretCount: 4 }),
      Object.freeze({ startOffset: 1, fretCount: 5 }),
      Object.freeze({ startOffset: 4, fretCount: 4 }),
      Object.freeze({ startOffset: 6, fretCount: 4 }),
      Object.freeze({ startOffset: 9, fretCount: 4 }),
    ] as const satisfies readonly FiveBoxWindow[]),
    "minor-pentatonic": Object.freeze([
      Object.freeze({ startOffset: 0, fretCount: 4 }),
      Object.freeze({ startOffset: 2, fretCount: 4 }),
      Object.freeze({ startOffset: 4, fretCount: 5 }),
      Object.freeze({ startOffset: 7, fretCount: 4 }),
      Object.freeze({ startOffset: 9, fretCount: 4 }),
    ] as const satisfies readonly FiveBoxWindow[]),
  });

export function generateScalePositions(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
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
  const lowString = validatedContext.value.tuning.strings[0];
  if (lowString === undefined) {
    return theoryFailure([
      {
        code: "invalid-input",
        field: "tuning.strings[0]",
        message: "Physical low string is missing.",
      },
    ]);
  }
  const firstRootFret = findAnchorRoot(
    lowString.pitchClass,
    root,
    validatedContext.value.capoFret,
  );
  if (firstRootFret > validatedContext.value.maxFret) {
    return theoryFailure([
      {
        code: "no-result",
        field: "scale.positions",
        message:
          "No low-string root anchor at or above the capo is playable in the configured neck range.",
      },
    ]);
  }

  const allNotes = generateWholeNeckNotes(
    validatedScale.value,
    root,
    validatedContext.value,
  );
  if (!allNotes.ok) {
    return allNotes;
  }

  const anchors = getPositionAnchors(validatedScale.value);
  if (!anchors.ok) {
    return anchors;
  }
  const fiveBoxWindows = anchors.value.fiveBoxWindows;
  const positions: ScalePosition[] = [];
  for (const [numberIndex, interval] of anchors.value.intervals.entries()) {
    const anchorFret = firstRootFret + interval;
    const fiveBoxWindow = fiveBoxWindows?.[numberIndex];
    const requestedStartFret =
      fiveBoxWindow === undefined
        ? anchorFret
        : firstRootFret + fiveBoxWindow.startOffset;
    const windowFretCount =
      fiveBoxWindow === undefined ? DEGREE_POSITION_FRETS : fiveBoxWindow.fretCount;
    const requestedEndFret = requestedStartFret + windowFretCount - 1;
    const isFiveBox = fiveBoxWindows !== undefined;
    const startFret = isFiveBox
      ? Math.max(requestedStartFret, validatedContext.value.capoFret)
      : Math.min(requestedStartFret, validatedContext.value.maxFret);
    const endFret = Math.min(requestedEndFret, validatedContext.value.maxFret);
    if (isFiveBox && startFret > endFret) {
      continue;
    }
    const scaleDegreeIndex = validatedScale.value.intervals.indexOf(interval);
    const notes = Object.freeze(
      allNotes.value.filter(
        (note) =>
          note.fret >= (isFiveBox ? startFret : anchorFret) && note.fret <= endFret,
      ),
    );
    const positionNumber = numberIndex + 1;
    positions.push(
      Object.freeze({
        id: `${validatedScale.value.id}:${root}:position-${positionNumber}`,
        number: positionNumber,
        startFret,
        endFret,
        requestedStartFret,
        requestedEndFret,
        clipped: isFiveBox
          ? requestedStartFret < startFret || requestedEndFret > endFret
          : anchorFret > validatedContext.value.maxFret ||
            requestedEndFret > validatedContext.value.maxFret,
        anchorStringIndex: 0 as const,
        anchorFret,
        anchorDegreeIndex: scaleDegreeIndex >= 0 ? scaleDegreeIndex : numberIndex,
        notes,
      }),
    );
  }

  return theorySuccess(Object.freeze(positions));
}

export function getScalePosition(
  scale: ScaleDefinition,
  root: PitchClass,
  positionNumber: number,
  context: FretboardContext,
): TheoryResult<ScalePosition> {
  const positions = generateScalePositions(scale, root, context);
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
          message: `Position must be an integer from 1 through ${positions.value.length}.`,
        },
      ])
    : theorySuccess(position);
}

function findAnchorRoot(
  openPitchClass: PitchClass,
  root: PitchClass,
  capoFret: number,
): number {
  const first = normalizePitchClass(root - openPitchClass);
  return capoFret + normalizePitchClass(first - capoFret);
}

interface PositionAnchors {
  readonly intervals: readonly number[];
  readonly fiveBoxWindows?: readonly FiveBoxWindow[] | undefined;
}

function getPositionAnchors(scale: ScaleDefinition): TheoryResult<PositionAnchors> {
  if (scale.positionSystem !== "five-box") {
    return theorySuccess(
      Object.freeze({ intervals: Object.freeze([...scale.intervals]) }),
    );
  }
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
  const fiveBoxWindows = FIVE_BOX_WINDOWS[parent.value.id];
  if (fiveBoxWindows === undefined) {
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
      fiveBoxWindows,
    }),
  );
}

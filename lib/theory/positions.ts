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

  const anchors = getAnchorIntervals(validatedScale.value);
  if (!anchors.ok) {
    return anchors;
  }
  const windowLastOffset = validatedScale.value.positionSystem === "five-box" ? 3 : 4;
  const positions = anchors.value.map((interval, numberIndex) => {
    const anchorFret = firstRootFret + interval;
    const unclippedEnd = anchorFret + windowLastOffset;
    const startFret = Math.min(anchorFret, validatedContext.value.maxFret);
    const endFret = Math.min(unclippedEnd, validatedContext.value.maxFret);
    const scaleDegreeIndex = validatedScale.value.intervals.indexOf(interval);
    const notes = Object.freeze(
      allNotes.value.filter((note) => note.fret >= anchorFret && note.fret <= endFret),
    );
    const positionNumber = numberIndex + 1;
    return Object.freeze({
      id: `${validatedScale.value.id}:${root}:position-${positionNumber}`,
      number: positionNumber,
      startFret,
      endFret,
      requestedEndFret: unclippedEnd,
      clipped:
        anchorFret > validatedContext.value.maxFret ||
        unclippedEnd > validatedContext.value.maxFret,
      anchorStringIndex: 0 as const,
      anchorFret,
      anchorDegreeIndex: scaleDegreeIndex >= 0 ? scaleDegreeIndex : numberIndex,
      notes,
    });
  });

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

function getAnchorIntervals(scale: ScaleDefinition): TheoryResult<readonly number[]> {
  if (scale.positionSystem !== "five-box") {
    return theorySuccess(Object.freeze([...scale.intervals]));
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
  return theorySuccess(parent.value.intervals);
}

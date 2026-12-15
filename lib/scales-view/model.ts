import type { AppSettings } from "@/lib/state/types";
import {
  generateScalePositions,
  generateWholeNeckNotes,
  getScaleDefinition,
  getScaleNotes,
  getScaleSpellings,
  normalizePitchClass,
  spellPitchClass,
  type FretboardNote,
  type Note,
  type ScaleDefinition,
  type ScalePosition,
} from "@/lib/theory";
import type { ScaleViewState } from "./query";

export interface DisplayScaleNote extends FretboardNote {
  readonly outsideScale: boolean;
}

export interface ScaleViewRange {
  readonly startFret: number;
  readonly endFret: number;
  readonly requestedStartFret: number;
  readonly requestedEndFret: number;
  readonly clipped: boolean;
  readonly anchorFret: number;
  readonly anchorDegreeIndex: number;
}

export interface ScaleViewModel {
  readonly ok: true;
  readonly definition: ScaleDefinition;
  readonly scalePitchClasses: readonly number[];
  readonly scaleSpellings: readonly Note[];
  readonly positions: readonly ScalePosition[];
  readonly selectedPosition: ScalePosition | null;
  readonly range: ScaleViewRange;
  readonly notes: readonly DisplayScaleNote[];
}

export interface ScaleViewFailure {
  readonly ok: false;
  readonly reason:
    | "unsupported-scale"
    | "position-unsupported"
    | "position-unavailable"
    | "notes-unavailable";
  readonly definition: ScaleDefinition | null;
  readonly positions: readonly ScalePosition[];
}

export function buildScaleViewModel(
  view: ScaleViewState,
  settings: AppSettings,
): ScaleViewModel | ScaleViewFailure {
  const definition = getScaleDefinition(view.scaleId);
  if (!definition.ok) {
    return {
      ok: false,
      reason: "unsupported-scale",
      definition: null,
      positions: Object.freeze([]),
    };
  }

  const context = {
    tuning: settings.tuning,
    capoFret: settings.capoFret,
    handedness: settings.handedness,
    maxFret: 24,
    accidentalPreference: settings.accidentalPreference,
  } as const;
  const wholeNotes = generateWholeNeckNotes(
    definition.value,
    view.rootPitchClass,
    context,
  );
  const positions = generateScalePositions(
    definition.value,
    view.rootPitchClass,
    context,
    view.positionSystem,
  );

  if (view.view === "whole" && !wholeNotes.ok) {
    return {
      ok: false,
      reason: "notes-unavailable",
      definition: definition.value,
      positions: positions.ok ? positions.value : Object.freeze([]),
    };
  }
  if (view.view === "position" && !positions.ok) {
    return {
      ok: false,
      reason: positions.errors.some((error) => error.code === "unsupported-combination")
        ? "position-unsupported"
        : "position-unavailable",
      definition: definition.value,
      positions: Object.freeze([]),
    };
  }

  const selectedPosition =
    view.view === "position"
      ? positions.ok
        ? (positions.value.find(
            (candidate) => candidate.patternId === String(view.position),
          ) ?? null)
        : null
      : null;

  if (view.view === "position" && selectedPosition === null) {
    return {
      ok: false,
      reason: "position-unavailable",
      definition: definition.value,
      positions: positions.ok ? positions.value : Object.freeze([]),
    };
  }

  const range: ScaleViewRange =
    selectedPosition === null
      ? {
          startFret: settings.capoFret,
          endFret: 24,
          requestedStartFret: settings.capoFret,
          requestedEndFret: 24,
          clipped: false,
          anchorFret: settings.capoFret,
          anchorDegreeIndex: 0,
        }
      : {
          startFret: selectedPosition.startFret,
          endFret: selectedPosition.endFret,
          requestedStartFret: selectedPosition.requestedStartFret,
          requestedEndFret: selectedPosition.requestedEndFret,
          clipped: selectedPosition.clipped,
          anchorFret: selectedPosition.anchorFret,
          anchorDegreeIndex: selectedPosition.anchorDegreeIndex,
        };

  const scaleNotes = selectedPosition?.notes ?? (wholeNotes.ok ? wholeNotes.value : []);
  const notes = view.showNonScale
    ? addNonScaleNotes(
        scaleNotes,
        definition.value,
        view.rootPitchClass,
        settings,
        range.startFret,
        range.endFret,
      )
    : scaleNotes.map((note) => Object.freeze({ ...note, outsideScale: false }));

  return Object.freeze({
    ok: true,
    definition: definition.value,
    scalePitchClasses: getScaleNotes(definition.value, view.rootPitchClass),
    scaleSpellings: getScaleSpellings(
      definition.value,
      view.rootPitchClass,
      settings.accidentalPreference,
    ),
    positions: positions.ok ? positions.value : Object.freeze([]),
    selectedPosition,
    range,
    notes: Object.freeze([...notes].sort(sortScaleNotes)),
  });
}

export function notesWithRootHighlight(
  notes: readonly DisplayScaleNote[],
  highlightRoots: boolean,
): readonly FretboardNote[] {
  return notes.map((note) =>
    Object.freeze({
      ...note,
      isRoot: highlightRoots && note.isRoot,
    }),
  );
}

function addNonScaleNotes(
  scaleNotes: readonly FretboardNote[],
  definition: ScaleDefinition,
  root: number,
  settings: AppSettings,
  startFret: number,
  endFret: number,
): readonly DisplayScaleNote[] {
  const scalePitchClasses = getScaleNotes(definition, root);
  const byPosition = new Set(
    scaleNotes.map((note) => `${note.stringIndex}:${note.fret}`),
  );
  const notes: DisplayScaleNote[] = scaleNotes.map((note) =>
    Object.freeze({ ...note, outsideScale: false }),
  );

  for (const [stringIndex, openNote] of settings.tuning.strings.entries()) {
    if (openNote.octave === undefined) {
      continue;
    }
    for (let fret = startFret; fret <= endFret; fret += 1) {
      if (byPosition.has(`${stringIndex}:${fret}`)) {
        continue;
      }
      const pitchClass = normalizePitchClass(openNote.pitchClass + fret);
      const soundingOctave = Math.floor(
        (openNote.octave * 12 + openNote.pitchClass + fret) / 12,
      );
      notes.push(
        Object.freeze({
          stringIndex,
          fret,
          pitchClass,
          spelling: spellPitchClass(
            pitchClass,
            settings.accidentalPreference,
            undefined,
            soundingOctave,
          ),
          interval: normalizePitchClass(pitchClass - root),
          scaleDegree: scalePitchClasses.indexOf(pitchClass) + 1,
          isRoot: false,
          outsideScale: true,
        }),
      );
    }
  }

  return Object.freeze(notes);
}

function sortScaleNotes(first: DisplayScaleNote, second: DisplayScaleNote): number {
  return (
    first.stringIndex - second.stringIndex ||
    first.fret - second.fret ||
    Number(first.outsideScale) - Number(second.outsideScale)
  );
}

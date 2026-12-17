import {
  getChordPitchClasses,
  getChordQuality,
  noteAtFret,
  normalizePitchClass,
} from "@/lib/theory";
import type {
  ChordSpec,
  ChordVoicing,
  FretboardNote,
  StringAction,
} from "@/lib/theory";
import type { AppSettings } from "@/lib/state/types";

import { formatPitchLabel, spellChordRoot } from "./labels";

export interface VoicingDiagram {
  readonly notes: readonly FretboardNote[];
  readonly startFret: number;
  readonly endFret: number;
  readonly fullPitchClasses: readonly number[];
  readonly missingPitchClasses: readonly number[];
  readonly omittedFifth: boolean;
}

export function createVoicingDiagram(
  chord: ChordSpec,
  voicing: ChordVoicing,
  settings: Pick<
    AppSettings,
    "tuning" | "capoFret" | "accidentalPreference" | "handedness"
  >,
): VoicingDiagram {
  const qualityResult = getChordQuality(chord.quality);
  const fullPitchResult = getChordPitchClasses(chord);
  const intervals = qualityResult.ok ? qualityResult.value.intervals : [];
  const fullPitchClasses = fullPitchResult.ok ? fullPitchResult.value : [];
  const missingPitchClasses = fullPitchClasses.filter(
    (pitchClass) => !voicing.pitchClasses.includes(pitchClass),
  );
  const omittedFifth =
    fullPitchClasses.includes(normalizePitchClass(chord.root + 7)) &&
    missingPitchClasses.includes(normalizePitchClass(chord.root + 7));

  const notes = voicing.strings.flatMap((action, stringIndex) => {
    if (action.kind === "muted") {
      return [];
    }
    const note = noteAtFret(
      settings.tuning,
      stringIndex,
      action.physicalFret,
      settings.capoFret,
      settings.accidentalPreference,
    );
    if (!note.ok) {
      return [];
    }
    const interval = normalizePitchClass(note.value.pitchClass - chord.root);
    const intervalIndex = intervals.indexOf(interval);
    return [
      {
        stringIndex,
        fret: action.physicalFret,
        pitchClass: note.value.pitchClass,
        spelling:
          interval === 0
            ? spellChordRoot(chord, settings.accidentalPreference)
            : note.value.spelling,
        interval,
        scaleDegree: intervalIndex + 1,
        isRoot: interval === 0,
      },
    ];
  });

  const soundingFrets = voicing.strings.flatMap((action) =>
    action.kind === "note" ? [action.physicalFret] : [],
  );
  const lowest = Math.min(settings.capoFret, ...soundingFrets);
  const highest = Math.max(settings.capoFret, ...soundingFrets);
  let startFret = Math.max(0, lowest - 1);
  const endFret = Math.min(24, Math.max(startFret + 3, highest + 1));
  if (endFret - startFret < 3) {
    startFret = Math.max(0, endFret - 3);
  }
  if (lowest === 0) {
    startFret = 0;
  }

  return {
    notes,
    startFret,
    endFret,
    fullPitchClasses,
    missingPitchClasses,
    omittedFifth,
  };
}

export function formatPitchInventory(
  pitchClasses: readonly number[],
  settings: Pick<AppSettings, "accidentalPreference">,
): string {
  return pitchClasses
    .map((pitchClass) => formatPitchLabel(pitchClass, settings.accidentalPreference))
    .join(" · ");
}

export function isOpenStringAction(action: StringAction, capoFret: number): boolean {
  return action.kind === "note" && action.physicalFret === capoFret;
}

import { spellPitchClass } from "@/lib/theory";
import type { AccidentalPreference, ChordSpec, Note, PitchClass } from "@/lib/theory";

const ACCIDENTAL_GLYPHS = Object.freeze({
  natural: "",
  sharp: "♯",
  flat: "♭",
} as const);

export const ROOT_PITCH_CLASSES = Object.freeze([
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
] as const satisfies readonly PitchClass[]);

export function formatNoteLabel(note: Note): string {
  return `${note.letter}${ACCIDENTAL_GLYPHS[note.accidental]}`;
}

export function formatPitchLabel(
  pitchClass: PitchClass,
  preference: AccidentalPreference,
): string {
  return formatNoteLabel(spellPitchClass(pitchClass, preference));
}

export function formatChordLabel(
  chord: Pick<ChordSpec, "root" | "quality" | "preferredSpelling">,
  preference: AccidentalPreference,
  qualityLabels: Readonly<Record<string, string>>,
): string {
  const spelling = chord.preferredSpelling ?? spellPitchClass(chord.root, preference);
  const quality = qualityLabels[chord.quality] ?? chord.quality;
  return `${formatNoteLabel(spelling)} ${quality}`;
}

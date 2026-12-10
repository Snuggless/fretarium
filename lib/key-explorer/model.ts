import {
  formatNote,
  type DiatonicChord,
  type KeyAnalysis,
  type KeySignature,
  type Note,
} from "@/lib/theory";

import { KEY_STRINGS } from "@/lib/strings/keys";

export function formatNoteName(note: Note): string {
  const formatted = formatNote(note);
  return formatted.ok ? formatted.value : "—";
}

export function formatKeyName(key: KeyAnalysis): string {
  return `${formatNoteName(key.tonicSpelling)} ${key.mode}`;
}

export function formatDiatonicChordName(chord: DiatonicChord): string {
  const root = formatNoteName(chord.rootSpelling);
  const suffix =
    chord.chord.quality === "min"
      ? "m"
      : chord.chord.quality === "dim"
        ? "dim"
        : chord.chord.quality === "maj"
          ? ""
          : chord.chord.quality;
  return `${root}${suffix}`;
}

export function formatChordQuality(quality: DiatonicChord["chord"]["quality"]): string {
  if (quality === "maj") {
    return KEY_STRINGS.quality.maj;
  }
  if (quality === "min") {
    return KEY_STRINGS.quality.min;
  }
  if (quality === "dim") {
    return KEY_STRINGS.quality.dim;
  }
  return KEY_STRINGS.quality.fallback;
}

export function formatKeySignature(signature: KeySignature): string {
  if (signature.sharps > 0) {
    return KEY_STRINGS.signature.sharps(signature.sharps);
  }
  if (signature.flats > 0) {
    return KEY_STRINGS.signature.flats(signature.flats);
  }
  return KEY_STRINGS.signature.none;
}

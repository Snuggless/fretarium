import type {
  AppSettings,
  ProgressionChord,
  SavedProgression,
} from "@/lib/state/types";
import type { ChordQualityId, ChordSpec, PitchClass } from "@/lib/theory";

const MAX_NAME_LENGTH = 80;

export function createRuntimeId(prefix: "chord" | "progression"): string {
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID().replaceAll("-", "")
      : Math.random().toString(36).slice(2);
  return `${prefix}-${Date.now().toString(36)}-${random}`.slice(0, 80);
}

export function createProgressionChord(
  root: PitchClass,
  quality: ChordQualityId,
  id = createRuntimeId("chord"),
): ProgressionChord {
  return {
    id,
    chord: {
      id: `${id}:${root}:${quality}`.slice(0, 80),
      root,
      quality,
    },
  };
}

export function appendProgressionChord(
  chords: readonly ProgressionChord[],
  chord: ProgressionChord,
): readonly ProgressionChord[] {
  return [...chords, chord];
}

export function replaceProgressionChord(
  chords: readonly ProgressionChord[],
  chordId: string,
  root: PitchClass,
  quality: ChordQualityId,
): readonly ProgressionChord[] {
  return chords.map((entry) =>
    entry.id === chordId
      ? {
          id: entry.id,
          chord: {
            id: `${entry.id}:${root}:${quality}`.slice(0, 80),
            root,
            quality,
          },
        }
      : entry,
  );
}

export function removeProgressionChord(
  chords: readonly ProgressionChord[],
  chordId: string,
): readonly ProgressionChord[] {
  return chords.filter((entry) => entry.id !== chordId);
}

export function moveItem<T>(
  items: readonly T[],
  index: number,
  direction: -1 | 1,
): readonly T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items;
  }
  const next = [...items];
  const item = next[index];
  const displaced = next[target];
  if (item === undefined || displaced === undefined) {
    return items;
  }
  next[index] = displaced;
  next[target] = item;
  return next;
}

export function moveProgressionChord(
  chords: readonly ProgressionChord[],
  chordId: string,
  direction: -1 | 1,
): readonly ProgressionChord[] {
  return moveItem(
    chords,
    chords.findIndex((entry) => entry.id === chordId),
    direction,
  );
}

export function selectVoicing(
  chords: readonly ProgressionChord[],
  chordId: string,
  voicingId: string,
): readonly ProgressionChord[] {
  return chords.map((entry) =>
    entry.id === chordId ? { ...entry, selectedVoicingId: voicingId } : entry,
  );
}

export function clearVoicing(
  chords: readonly ProgressionChord[],
  chordId: string,
): readonly ProgressionChord[] {
  return chords.map((entry) =>
    entry.id === chordId ? { id: entry.id, chord: entry.chord } : entry,
  );
}

export function progressionChordsFromSpecs(
  specs: readonly ChordSpec[],
): readonly ProgressionChord[] {
  return specs.map((chord, index) => ({
    id: createRuntimeId("chord").slice(0, 80),
    chord: {
      ...chord,
      id: `${chord.id}:${index + 1}`.slice(0, 80),
    },
  }));
}

export function normalizeProgressionName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH);
}

export function buildSavedProgression(
  id: string,
  name: string,
  chords: readonly ProgressionChord[],
  settings: AppSettings,
  updatedAt = new Date().toISOString(),
): SavedProgression | undefined {
  const normalizedName = normalizeProgressionName(name);
  if (normalizedName.length === 0 || chords.length === 0) {
    return undefined;
  }
  return {
    id,
    name: normalizedName,
    chords: structuredClone(chords),
    settingsSnapshot: structuredClone(settings),
    updatedAt,
  };
}

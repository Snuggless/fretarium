export const FRETBOARD_STRINGS = {
  scroll: (label: string) => `${label}; scroll horizontally to inspect all frets`,
  description:
    "Strings are listed from physical low to high. Notes are repeated in a structured list after the diagram.",
  interactiveNote: (note: string, stringIndex: number, fret: number) =>
    `${note} on string ${stringIndex + 1}, fret ${fret}`,
  muted: (stringIndex: number) => `String ${stringIndex + 1} is muted.`,
  note: (
    stringIndex: number,
    fret: number,
    note: string,
    isRoot: boolean,
    state: string | undefined,
  ) =>
    `String ${stringIndex + 1}, fret ${fret}, ${note}` +
    `${isRoot ? ", root" : ""}${state ? `, ${state}` : ""}.`,
} as const;

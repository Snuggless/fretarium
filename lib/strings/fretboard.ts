const MARKER_STRINGS = {
  selected: {
    label: "selected",
    symbol: "◆",
  },
  correct: {
    label: "correct",
    symbol: "✓",
  },
  incorrect: {
    label: "incorrect",
    symbol: "×",
  },
} as const;

export type FretboardActionState = keyof typeof MARKER_STRINGS;

function noteStateSuffix(
  isRoot: boolean,
  state: FretboardActionState | undefined,
): string {
  return (
    `${isRoot ? ", root" : ""}` + `${state ? `, ${MARKER_STRINGS[state].label}` : ""}`
  );
}

export const FRETBOARD_STRINGS = {
  marker: MARKER_STRINGS,
  scroll: (label: string) => `${label}; scroll horizontally to inspect all frets`,
  description:
    "Strings are listed from physical low to high. Notes are repeated in a structured list after the diagram.",
  interactiveNote: (
    note: string,
    stringIndex: number,
    fret: number,
    isRoot: boolean,
    state: FretboardActionState | undefined,
  ) =>
    `${note} on string ${stringIndex + 1}, fret ${fret}` +
    noteStateSuffix(isRoot, state),
  muted: (stringIndex: number) => `String ${stringIndex + 1} is muted.`,
  note: (
    stringIndex: number,
    fret: number,
    note: string,
    isRoot: boolean,
    state: FretboardActionState | undefined,
  ) =>
    `String ${stringIndex + 1}, fret ${fret}, ${note}` +
    `${noteStateSuffix(isRoot, state)}.`,
} as const;

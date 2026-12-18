export const KEY_EXPLORER_ROUTES = Object.freeze({
  circle: "/circle/",
  progressions: "/chords/",
  scales: "/scales/",
});

export const KEY_EXPLORER_QUERY = Object.freeze({
  key: "key",
  mode: "mode",
  template: "template",
  version: "v",
  scale: "scale",
  root: "root",
  view: "view",
  position: "position",
  system: "system",
  label: "label",
});

export const KEY_EXPLORER_SCALE_DEFAULTS = Object.freeze({
  version: "2",
  view: "position",
  system: "caged",
  position: "C",
  label: "degree",
});

export const KEY_STRINGS = Object.freeze({
  page: Object.freeze({
    title: "Circle of fifths",
    metadataTitle: "Circle of Fifths & Key Explorer",
    mainLabel: "Key explorer",
    description:
      "Explore major and minor keys, key signatures, relative keys, and diatonic guitar chords with an interactive circle of fifths.",
  }),
  ring: Object.freeze({
    label: "Circle of fifths keys",
    instructions:
      "Use Left and Right Arrow to move clockwise or counterclockwise. Use Down Arrow for the relative minor and Up Arrow for the major key. Home and End move to the first and last keys.",
    selected: "Selected",
    keyLabel: (keyName: string, mode: "major" | "minor", relativeName: string) =>
      `${keyName} ${mode}; relative ${mode === "major" ? "minor" : "major"} ${relativeName}`,
  }),
  selection: Object.freeze({
    signature: "Key signature",
    relativeMajor: "Relative major",
    relativeMinor: "Relative minor",
    relativeAction: (keyName: string, mode: "major" | "minor") =>
      `Switch to ${keyName} ${mode}`,
    spelling: "Note spelling",
    spellingHelp:
      "Changes names at enharmonic positions for this circle workflow without changing your global setting. Established key signatures keep their required spelling.",
  }),
  signature: Object.freeze({
    none: "No sharps or flats",
    sharps: (count: number) => `${count} ${count === 1 ? "sharp" : "sharps"}`,
    flats: (count: number) => `${count} ${count === 1 ? "flat" : "flats"}`,
  }),
  table: Object.freeze({
    caption: (keyName: string, mode: "major" | "minor") =>
      `Diatonic triads in ${keyName} ${mode}`,
    degree: "Degree",
    roman: "Roman numeral",
    chord: "Chord",
  }),
  destinations: Object.freeze({
    title: "Continue with this key",
    scaleAction: (keyName: string, mode: "major" | "minor") =>
      `Open ${keyName} ${mode} scale`,
    scaleTitle: "Scale view",
    scaleDetail: "Position 1 · degree labels",
    templateAction: (keyName: string, mode: "major" | "minor", templateName: string) =>
      `Open ${keyName} ${mode} with the ${templateName} progression template`,
    templateDetail: "Open in chord progression",
    unavailable:
      "Destination links are unavailable for this selection. Choose another key and try again.",
  }),
  quality: Object.freeze({
    maj: "Major",
    min: "Minor",
    dim: "Diminished",
    fallback: "Chord",
  }),
  error: Object.freeze({
    title: "Key explorer unavailable",
    message: "The circle could not be generated. Reload the page to try again.",
  }),
});

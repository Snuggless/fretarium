export const SETTINGS_STRINGS = {
  title: "Instrument & browser",
  intro:
    "One instrument model drives every fretboard. All saved data stays in this browser.",
  instrument: "Instrument",
  instrumentHelp: "Pitch, physical fret, and string order.",
  tuning: "Tuning",
  custom: "Custom six-string tuning",
  customOption: "Custom",
  customHint:
    "Enter physical low string to high string with an octave, for example E2, A2, D3, G3, B3, E4.",
  applyTuning: "Apply custom tuning",
  capo: "Capo fret",
  handedness: "Display handedness",
  accidental: "Note spelling",
  appearance: "Appearance",
  theme: "Theme",
  data: "Browser data",
  privacy:
    "Settings, progressions, and trainer statistics are stored only in this browser. Fretarium does not synchronize them.",
  export: "Export JSON",
  import: "Import JSON",
  importHelp:
    "Validated JSON, maximum 1 MiB. Current data changes only after all records pass.",
  resetAll: "Reset all Fretarium data",
  resetTrainer: "Reset trainer statistics",
  confirm: "Yes, reset now",
  cancel: "Keep my data",
  version: "Schema version 1",
  invalidFile: "The selected import is invalid and was not applied.",
  oversizedFile: "The file exceeds the 1 MiB limit.",
  unreadableFile: "The file could not be read.",
  imported: "Data was validated and imported.",
  unsaved: "Changes currently remain in this session. Use export to keep a copy.",
  trainerReset:
    "Trainer statistics were reset. Progressions and settings are unchanged.",
  dataReset: "All local Fretarium data was reset.",
  appearanceHelp: "Choose a manual finish or follow the system.",
  noCapo: "No capo",
  fret: (fret: number) => `Fret ${fret}`,
  string: (stringIndex: number) => `String ${stringIndex + 1}`,
  handednessOptions: {
    right: "Right-handed",
    left: "Left-handed",
  },
  accidentalOptions: {
    sharp: "Sharps (♯)",
    flat: "Flats (♭)",
  },
  themeOptions: {
    system: "System",
    light: "Light",
    dark: "Dark",
  },
  confirmTrainer: "Reset attempts, score, and streaks only?",
  confirmAll:
    "Delete all saved Fretarium settings, progressions, and trainer statistics from this browser?",
} as const;

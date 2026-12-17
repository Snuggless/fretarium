export const SCALE_STRINGS = {
  metadata: {
    title: "Guitar Scale Explorer",
    description:
      "Explore guitar scales across the fretboard with explicit CAGED, 3NPS, pentatonic, and degree-pattern systems for your tuning and capo.",
  },
  page: {
    title: "Scale Explorer",
    intro:
      "Choose a root and scale, then work from a whole-neck map or an explicitly named fingering pattern.",
    currentInstrument: "Current instrument",
    loading: "Applying your instrument settings and shared scale view…",
  },
  controls: {
    title: "Shape the scale",
    scale: "Scale",
    root: "Root",
    spelling: "Spelling",
    sharps: "Sharps",
    flats: "Flats",
    view: "Fretboard view",
    wholeNeck: "Whole neck",
    position: "Pattern position",
    system: "Position system",
    positionLabel: "Pattern",
    cagedLabel: "CAGED shape",
    label: "Marker labels",
    labelDetail: "These markers show pitch geometry, not finger assignments.",
    note: "Note",
    interval: "Interval",
    degree: "Degree",
    roots: "Highlight roots",
    rootsDetail: "Use a heavier marker and a non-colour-only root ring.",
    nonScale: "Show non-scale notes",
    nonScaleDetail: "Add the remaining chromatic notes inside this fret range.",
  },
  instrument: {
    tuning: "Tuning",
    capo: "Capo",
    handedness: "Handedness",
    spelling: "Spelling",
    right: "Right-handed",
    left: "Left-handed",
    sharpNames: "Sharp names",
    flatNames: "Flat names",
    openCapo: "Open",
  },
  warning: {
    title: "This scale link needed a reset",
    message:
      "Unsupported fields used documented safe defaults. Valid fields were kept; no link values were displayed.",
    defaults:
      "Defaults: A minor pentatonic, position 1, degree labels, highlighted roots, and non-scale notes hidden.",
    dismiss: "Dismiss scale-link warning",
    migratedTitle: "This removed five-shape link was migrated",
    migratedMessage:
      "The five-shape system was removed. Major and mode links map Shape 1–5 to C–A–G–E–D; other seven-note scales reset to their supported default. Copy the link to save the current system name.",
    removedTitle: "This legacy position system was removed",
    removedMessage:
      "The old seven-note degree window is no longer supported. Valid scale and display choices were kept, and this pattern was reset to CAGED C. Copy the link to save an explicit current view.",
  },
  status: {
    system: "System",
    pattern: "Pattern",
    anchor: "Anchor",
    parent: "Mode relationship",
    handPosition: "Hand path",
    range: "Range",
    clipped: "Window",
    notes: "Locations",
    wholeAnchor: "Neck start",
    notClipped: "Not clipped",
    rootOn: "Root highlight on",
    rootOff: "Root highlight off",
    nonScaleOn: "Non-scale notes shown",
    nonScaleOff: "Non-scale notes hidden",
  },
  notes: {
    heading: "Structured note list",
    summary: "Show note locations",
    root: "root",
    outside: "non-scale",
    degreePrefix: "degree",
    intervalPrefix: "interval",
    legendScale: "Scale note",
    legendRoot: "Root",
    legendOutside: "Outside the scale; degree label 0",
  },
  sharing: {
    title: "Share this scale",
    description:
      "The link stores this route state only. It does not contain or replace your instrument settings.",
    label: "Client-readable scale link",
    share: "Share",
    copy: "Copy link",
    pending: "Sharing scale…",
    shared: "Scale shared.",
    cancelled: "Scale sharing cancelled.",
    failed: "The scale could not be shared. Use Copy link instead.",
    copied: "Scale link copied.",
    manual: "Select the link and copy it manually.",
  },
  errors: {
    title: "This neck range has no available scale position",
    position:
      "The first root anchor is beyond the supported neck. Lower the capo or switch to the whole-neck view.",
    whole:
      "No scale notes fall inside the current playable neck range. Try a different tuning or lower the capo.",
    unsupported:
      "CAGED patterns require the standard E–A–D–G–B–E tuning. Choose 3NPS or whole neck, or restore standard tuning.",
    showWhole: "Show whole neck",
  },
  accessibility: {
    warningRegion: "Scale-link validation",
    positionButtons: "Available scale positions",
    noteList: "Scale note locations by string and fret",
    fretboardRegion: "Scale fretboard",
    scalePitchClasses: "Scale pitch classes",
    scaleStatus: "Scale view status",
    legend: "Fretboard legend",
  },
  format: {
    scaleTitle: (root: string, scale: string) => `${root} ${scale}`,
    shareText: (root: string, scale: string) =>
      `Explore ${root} ${scale} on the Fretarium guitar fretboard.`,
    position: (position: number | string) => `Position ${position}`,
    positionButton: (position: number | string) => `Position ${position}`,
    patternButton: (system: string, pattern: string) =>
      system === "caged" ? `${pattern} shape` : `Position ${pattern}`,
    systemOptionLabel: (system: string) => {
      if (system === "3nps") {
        return "3NPS";
      }
      if (system === "five-box") {
        return "Five-box";
      }
      if (system === "degree-per-position") {
        return "Degree positions";
      }
      return "CAGED";
    },
    systemLabel: (system: string) => {
      if (system === "3nps") {
        return "3NPS · tonic-first, lowest playable cycle";
      }
      if (system === "caged") {
        return "CAGED";
      }
      if (system === "five-box") {
        return "Five-box pentatonic";
      }
      return "Degree positions";
    },
    systemDescription: (system: string) => {
      if (system === "3nps") {
        return "Tonic-first numbering. Position 1 starts at the lowest playable root and later patterns wrap down the neck when needed.";
      }
      if (system === "caged") {
        return "Five standard-tuning shapes identified by C, A, G, E, and D.";
      }
      if (system === "five-box") {
        return "Five parent-pentatonic boxes with two scale locations per string.";
      }
      return "One position begins on each degree of the scale.";
    },
    fretRange: (start: number, end: number) =>
      start === end ? `Fret ${start}` : `Frets ${start}–${end}`,
    anchor: (fret: number, stringNumber = 1) => `String ${stringNumber}, fret ${fret}`,
    handPosition: (fret: number, upperStringShiftFret?: number) =>
      upperStringShiftFret === undefined
        ? `Index position, fret ${fret}`
        : `Index starts at fret ${fret}; upper strings shift to fret ${upperStringShiftFret}`,
    parentMajor: (root: string, modeDegree: number, parentPosition?: number) =>
      `Mode degree ${modeDegree}; parent ${root} major${
        parentPosition === undefined ? "" : `, position ${parentPosition}`
      }`,
    neckStart: (fret: number) => `Neck start, fret ${fret}`,
    clipped: (
      start: number,
      end: number,
      requestedStart: number,
      requestedEnd: number,
    ) =>
      `Clipped to frets ${start}–${end}; requested frets ${requestedStart}–${requestedEnd}`,
    noteCount: (count: number) => `${count} ${count === 1 ? "location" : "locations"}`,
    structuredNote: (
      stringNumber: number,
      fret: number,
      name: string,
      degree: number,
      interval: number,
      isRoot: boolean,
      outsideScale: boolean,
    ) => {
      const details = [
        degree === 0 ? SCALE_STRINGS.notes.outside : `degree ${degree}`,
        `interval ${interval}`,
        isRoot ? SCALE_STRINGS.notes.root : "",
        outsideScale && degree !== 0 ? SCALE_STRINGS.notes.outside : "",
      ].filter(Boolean);
      return `String ${stringNumber}, fret ${fret}, ${name}${details.length > 0 ? `, ${details.join(", ")}` : ""}.`;
    },
    diagramLabel: (
      root: string,
      scale: string,
      system: string,
      view: string,
      start: number,
      end: number,
    ) =>
      `${root} ${scale}, ${system}, ${view}, ${start === end ? `fret ${start}` : `frets ${start} through ${end}`}`,
    noteListLabel: (context: string) =>
      `${context}. Scale note locations by string and fret`,
  },
} as const;

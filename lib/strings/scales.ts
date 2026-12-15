export const SCALE_STRINGS = {
  metadata: {
    title: "Guitar Scale Explorer",
    description:
      "Explore guitar scales across the fretboard with tuning-aware whole-neck maps and numbered positions for your tuning and capo.",
  },
  page: {
    title: "Scale Explorer",
    intro:
      "Choose a root and scale, then work from a whole-neck map or a degree-anchored position.",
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
    position: "Numbered position",
    positionLabel: "Position",
    label: "Marker labels",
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
  },
  status: {
    anchor: "Anchor",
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
    copy: "Copy link",
    copied: "Scale link copied.",
    manual: "Select the link and copy it manually.",
  },
  errors: {
    title: "This neck range has no available scale position",
    position:
      "The first root anchor is beyond the supported neck. Lower the capo or switch to the whole-neck view.",
    whole:
      "No scale notes fall inside the current playable neck range. Try a different tuning or lower the capo.",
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
    position: (position: number) => `Position ${position}`,
    positionButton: (position: number) => `Position ${position}`,
    fretRange: (start: number, end: number) =>
      start === end ? `Fret ${start}` : `Frets ${start}–${end}`,
    anchor: (fret: number) => `Low string, fret ${fret}`,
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
      view: string,
      start: number,
      end: number,
    ) =>
      `${root} ${scale}, ${view}, ${start === end ? `fret ${start}` : `frets ${start} through ${end}`}`,
  },
} as const;

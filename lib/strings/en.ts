export const STRINGS = {
  product: {
    name: "Fretarium",
    shortDescription: "Privacy-first, offline guitar theory for the modern fretboard.",
  },
  seo: {
    home: {
      title: "Guitar Theory for Your Fretboard",
      description:
        "Explore guitar chords, progressions, scales, keys, and note practice in a free, privacy-first workbench that works offline. Your practice stays in this browser.",
    },
    settings: {
      title: "Settings",
      description:
        "Manage Fretarium's local appearance, instrument, and browser data settings.",
    },
    offline: {
      title: "Offline",
      description:
        "Fretarium's offline fallback page. Return to the workbench to continue using its guitar theory tools.",
    },
    socialImageAlt: "Fretarium six-string fretboard mark",
  },
  navigation: {
    home: "Workbench",
    chords: "Chords",
    scales: "Scales",
    trainer: "Trainer",
    circle: "Keys",
    settings: "Settings",
    menu: "Open navigation",
  },
  shell: {
    skip: "Skip to main content",
    local: "Browser only",
    primaryNavigation: "Primary",
  },
  home: {
    eyebrow: "Static · private · instrument-first",
    title: "Guitar theory, measured to your fretboard.",
    intro:
      "A local-first workbench for chords, scales, keys, and deliberate note practice. Nothing leaves this browser.",
    primaryAction: "Open chord workbench",
    toolsLabel: "Fretarium tools",
    footerLicense: "MIT licensed · v1",
    footerPrivacy: "Open-source guitar practice, under no cloud.",
    neckLabel: "Six guitar strings",
    capabilities: [
      {
        href: "/chords/",
        label: "Chord workbench",
        detail: "Generated voicings, never copied charts.",
      },
      {
        href: "/scales/",
        label: "Scale paths",
        detail: "Whole-neck views and degree-anchored positions.",
      },
      {
        href: "/circle/",
        label: "Key explorer",
        detail: "Circle of fifths, signatures, relatives, and chords.",
      },
      {
        href: "/trainer/",
        label: "Note trainer",
        detail: "Focused recall practice without audio or an account.",
      },
    ],
  },
  pwa: {
    title: "A Fretarium update is ready.",
    body: "Your current session stays active until you choose update.",
    update: "Update now",
    registrationWarning:
      "Offline installation could not be completed. Online use is still available.",
  },
  offline: {
    title: "This route is outside the offline case.",
    body: "Fretarium is installed locally, but this exact route was not part of the cached v1 set. Return to the workbench or reopen a cached tool.",
    returnHome: "Return to the workbench",
  },
  state: {
    saving: "Saving in this browser…",
    saved: "Saved in this browser",
    loadWarningTitle: "Fretarium data needs attention",
    reset: "Reset saved data",
    export: "Export data",
    import: "Import data",
    dismiss: "Dismiss",
  },
  errors: {
    noVoicings: "No playable voicing matches these constraints.",
    invalidScaleLink:
      "Some scale-link values were unsupported. Fretarium used safe defaults.",
    invalidImport: "The import was not applied. Existing data is unchanged.",
  },
  actions: {
    add: "Add chord",
    save: "Save progression",
    cancel: "Cancel",
    delete: "Delete",
    close: "Close",
    resetFilters: "Reset filters",
    retry: "Try again",
  },
} as const;

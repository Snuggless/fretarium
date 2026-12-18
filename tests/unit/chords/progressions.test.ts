import { describe, expect, it } from "vitest";

import { cloneState } from "@/lib/state/defaults";
import {
  appendProgressionChord,
  buildSavedProgression,
  createKeyAnalysis,
  createProgressionChord,
  createVoicingDiagram,
  expandTemplateForKey,
  filterVoicings,
  formatChordLabel,
  formatPitchInventory,
  moveProgressionChord,
  paginateVoicings,
  parseProgressionLaunchQuery,
  removeProgressionChord,
  replaceProgressionChord,
  romanNumeralForChord,
  selectVoicing,
  type VoicingFilters,
} from "@/lib/progressions";
import { CHORD_STRINGS } from "@/lib/strings/chords";
import type { ChordVoicing } from "@/lib/theory";

function fakeVoicing(id: string, overrides: Partial<ChordVoicing> = {}): ChordVoicing {
  return {
    id,
    chordId: "chord",
    strings: [
      { kind: "muted" },
      { kind: "note", physicalFret: 0, finger: 0 },
      { kind: "note", physicalFret: 2, finger: 2 },
      { kind: "note", physicalFret: 2, finger: 3 },
      { kind: "muted" },
      { kind: "note", physicalFret: 0, finger: 0 },
    ],
    baseFret: 2,
    lowestFret: 0,
    highestFret: 2,
    fretSpan: 0,
    soundedStrings: 4,
    openStrings: 2,
    mutedStrings: 2,
    pitchClasses: [0, 4, 7],
    soundedPitchClasses: [0, 4, 7, 0],
    bassPitchClass: 0,
    difficulty: { score: 4, level: "easy", reasons: [] },
    ...overrides,
  };
}

describe("progression editor operations", () => {
  it("appends, replaces, reorders, selects, and removes without mutating inputs", () => {
    const first = createProgressionChord(0, "maj", "chord-one");
    const second = createProgressionChord(2, "min", "chord-two");
    const original = [first] as const;

    let chords = appendProgressionChord(original, second);
    chords = moveProgressionChord(chords, "chord-two", -1);
    expect(chords.map((entry) => entry.id)).toEqual(["chord-two", "chord-one"]);

    chords = selectVoicing(chords, "chord-two", "chord-two:shape");
    expect(chords[0]?.selectedVoicingId).toBe("chord-two:shape");

    chords = replaceProgressionChord(chords, "chord-two", 4, "7");
    expect(chords[0]).toMatchObject({
      id: "chord-two",
      chord: { root: 4, quality: "7" },
    });
    expect(chords[0]?.selectedVoicingId).toBeUndefined();

    chords = removeProgressionChord(chords, "chord-one");
    expect(chords).toHaveLength(1);
    expect(original).toEqual([first]);
  });

  it("builds valid saved snapshots and rejects unnamed or empty progressions", () => {
    const state = cloneState();
    const chord = createProgressionChord(9, "min", "chord-a-minor");
    const saved = buildSavedProgression(
      "progression-one",
      "  Practice set  ",
      [chord],
      state.settings,
      "2026-12-10T20:00:00.000Z",
    );

    expect(saved).toMatchObject({
      id: "progression-one",
      name: "Practice set",
      updatedAt: "2026-12-10T20:00:00.000Z",
      settingsSnapshot: state.settings,
    });
    expect(
      buildSavedProgression("progression-empty", "Empty", [], state.settings),
    ).toBeUndefined();
    expect(
      buildSavedProgression("progression-unnamed", " ", [chord], state.settings),
    ).toBeUndefined();
  });
});

describe("complete voicing filtering and pagination", () => {
  const values = [
    fakeVoicing("open-easy"),
    fakeVoicing("barre-medium", {
      openStrings: 0,
      baseFret: 6,
      barre: {
        fret: 6,
        fromPhysicalString: 1,
        toPhysicalString: 4,
        finger: 1,
      },
      difficulty: { score: 10, level: "medium", reasons: ["barre: 4"] },
    }),
    fakeVoicing("high-hard", {
      openStrings: 0,
      baseFret: 14,
      difficulty: { score: 18, level: "hard", reasons: ["neck position: 2"] },
    }),
  ];

  it("combines stable open, barre, region, and difficulty filters", () => {
    const filters: VoicingFilters = {
      openStrings: "none",
      barre: "required",
      region: "low",
      difficulty: "medium",
    };

    expect(filterVoicings(values, filters).map((value) => value.id)).toEqual([
      "barre-medium",
    ]);
  });

  it("pages every complete result without dropping or truncating identities", () => {
    const complete = Array.from({ length: 31 }, (_, index) =>
      fakeVoicing(`voicing-${index}`),
    );
    const pages = Array.from({ length: 3 }, (_, index) =>
      paginateVoicings(complete, index + 1),
    );
    expect(pages.map((page) => page.values.length)).toEqual([12, 12, 7]);
    expect(pages.flatMap((page) => page.values.map((value) => value.id))).toEqual(
      complete.map((value) => value.id),
    );
  });
});

describe("template and voicing presentation helpers", () => {
  const key = createKeyAnalysis(0, "major", "sharp");

  it.each([
    ["I-V-vi-IV", [0, 7, 9, 5], ["maj", "maj", "min", "maj"]],
    ["ii-V-I", [2, 7, 0], ["min", "maj", "maj"]],
    ["12-bar-blues", [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7], Array(12).fill("7")],
  ] as const)("expands %s in the selected key", (templateId, roots, qualities) => {
    const result = expandTemplateForKey(templateId, key);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.map((chord) => chord.root)).toEqual(roots);
      expect(result.value.map((chord) => chord.quality)).toEqual(qualities);
    }
  });

  it("reports diatonic and quality-extended Roman numerals", () => {
    expect(romanNumeralForChord({ id: "c-major", root: 0, quality: "maj" }, key)).toBe(
      "I",
    );
    expect(romanNumeralForChord({ id: "c-seven", root: 0, quality: "7" }, key)).toBe(
      "I7",
    );
    expect(romanNumeralForChord({ id: "g-seven", root: 7, quality: "7" }, key)).toBe(
      "V7",
    );
    expect(
      romanNumeralForChord({ id: "chromatic", root: 1, quality: "maj" }, key),
    ).toBeUndefined();
  });

  it("separates a practical omitted-fifth shape from the complete inventory", () => {
    const chord = { id: "c-seven", root: 0, quality: "7" as const };
    const voicing = fakeVoicing("c-seven-practical", {
      chordId: chord.id,
      strings: [
        { kind: "muted" },
        { kind: "note", physicalFret: 3, finger: 3 },
        { kind: "note", physicalFret: 2, finger: 2 },
        { kind: "note", physicalFret: 3, finger: 4 },
        { kind: "note", physicalFret: 1, finger: 1 },
        { kind: "muted" },
      ],
      baseFret: 1,
      lowestFret: 1,
      highestFret: 3,
      fretSpan: 2,
      openStrings: 0,
      mutedStrings: 2,
      pitchClasses: [0, 4, 10],
      soundedPitchClasses: [0, 4, 10, 0],
      difficulty: { score: 10, level: "medium", reasons: [] },
    });
    const state = cloneState();
    const diagram = createVoicingDiagram(chord, voicing, state.settings);

    expect(diagram.omittedFifth).toBe(true);
    expect(diagram.missingPitchClasses).toEqual([7]);
    expect(diagram.fullPitchClasses).toEqual([0, 4, 7, 10]);
    expect(formatPitchInventory(diagram.fullPitchClasses, state.settings)).toBe(
      "C · E · G · A♯",
    );
    expect(formatPitchInventory(voicing.pitchClasses, state.settings)).toBe(
      "C · E · A♯",
    );
    expect(formatChordLabel(chord, "sharp", CHORD_STRINGS.qualities)).toBe(
      "C Dominant seventh",
    );
  });

  it.each([
    [0, "C Major", "C Major"],
    [1, "C♯ Major", "D♭ Major"],
    [2, "D Major", "D Major"],
    [3, "D♯ Major", "E♭ Major"],
    [4, "E Major", "E Major"],
    [5, "F Major", "F Major"],
    [6, "F♯ Major", "G♭ Major"],
    [7, "G Major", "G Major"],
    [8, "G♯ Major", "A♭ Major"],
    [9, "A Major", "A Major"],
    [10, "A♯ Major", "B♭ Major"],
    [11, "B Major", "B Major"],
  ] as const)(
    "formats pitch class %s from the live accidental preference",
    (root, sharp, flat) => {
      const chord = {
        id: `major-${root}`,
        root,
        quality: "maj" as const,
      };

      expect(formatChordLabel(chord, "sharp", CHORD_STRINGS.qualities)).toBe(sharp);
      expect(formatChordLabel(chord, "flat", CHORD_STRINGS.qualities)).toBe(flat);
    },
  );

  it("retains a preferred spelling only for its matching preference", () => {
    const chord = {
      id: "key-required-e-sharp",
      root: 5 as const,
      quality: "maj" as const,
      preferredSpelling: {
        letter: "E" as const,
        accidental: "sharp" as const,
      },
    };

    expect(formatChordLabel(chord, "sharp", CHORD_STRINGS.qualities)).toBe("E♯ Major");
    expect(formatChordLabel(chord, "flat", CHORD_STRINGS.qualities)).toBe("F Major");
  });
});

describe("progression launch queries", () => {
  it("validates key spelling, mode, and template before opening a workflow", () => {
    expect(parseProgressionLaunchQuery("?key=C%23&mode=minor&template=ii-V-I")).toEqual(
      {
        ok: true,
        value: {
          keyRoot: 1,
          mode: "minor",
          templateId: "ii-V-I",
          accidentalPreference: "sharp",
        },
      },
    );
  });

  it("ignores an empty query and rejects unsupported values field by field", () => {
    expect(parseProgressionLaunchQuery("")).toEqual({
      ok: true,
      value: undefined,
    });
    expect(
      parseProgressionLaunchQuery("?key=H&mode=locrian&template=unknown"),
    ).toMatchObject({
      ok: false,
      errors: [{ field: "query.key" }],
    });
  });
});

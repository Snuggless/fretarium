import { describe, expect, it } from "vitest";

import {
  CIRCLE_OF_FIFTHS_PITCH_CLASSES,
  PROGRESSION_TEMPLATES,
  analyzeKey,
  analyzeKeySafely,
  expandProgressionTemplate,
  formatNote,
  generateProgressionTemplate,
  getCircleOfFifths,
  getProgressionTemplate,
  getRelativeKey,
  getRomanNumeral,
  spellPitchClass,
  type KeyMode,
  type TheoryResult,
} from "@/lib/theory";

function successValue<T>(result: TheoryResult<T>): T {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.errors));
  }
  return result.value;
}

const EXPECTED_MAJOR_SIGNATURES = [
  [0, 0],
  [7, 0],
  [2, 0],
  [0, 3],
  [4, 0],
  [0, 1],
  [6, 0],
  [1, 0],
  [0, 4],
  [3, 0],
  [0, 2],
  [5, 0],
] as const;

const EXPECTED_MINOR_SIGNATURES = [
  [0, 3],
  [4, 0],
  [0, 1],
  [6, 0],
  [1, 0],
  [0, 4],
  [3, 0],
  [0, 2],
  [5, 0],
  [0, 0],
  [7, 0],
  [2, 0],
] as const;

describe("major and minor key analysis", () => {
  it("calculates every major and minor key signature in preference order", () => {
    for (let tonic = 0; tonic < 12; tonic += 1) {
      const major = analyzeKey(tonic, "major", "sharp");
      const minor = analyzeKey(tonic, "minor", "sharp");
      expect([major.signature.sharps, major.signature.flats]).toEqual(
        EXPECTED_MAJOR_SIGNATURES[tonic],
      );
      expect([minor.signature.sharps, minor.signature.flats]).toEqual(
        EXPECTED_MINOR_SIGNATURES[tonic],
      );
      expect(major.scalePitchClasses).toHaveLength(7);
      expect(minor.scalePitchClasses).toHaveLength(7);
    }
  });

  it("chooses established flat enharmonics and the preferred tie spellings", () => {
    const sharpCis = analyzeKey(1, "major", "sharp");
    const flatDes = analyzeKey(1, "major", "flat");
    const sharpFis = analyzeKey(6, "major", "sharp");
    const flatGes = analyzeKey(6, "major", "flat");
    const sharpEs = analyzeKey(3, "minor", "sharp");
    const flatEs = analyzeKey(3, "minor", "flat");

    expect(successValue(formatNote(sharpCis.tonicSpelling))).toBe("C#");
    expect(successValue(formatNote(flatDes.tonicSpelling))).toBe("Db");
    expect(sharpCis.signature).toEqual({ sharps: 7, flats: 0 });
    expect(flatDes.signature).toEqual({ sharps: 0, flats: 5 });
    expect(successValue(formatNote(sharpFis.tonicSpelling))).toBe("F#");
    expect(successValue(formatNote(flatGes.tonicSpelling))).toBe("Gb");
    expect(successValue(formatNote(sharpEs.tonicSpelling))).toBe("D#");
    expect(successValue(formatNote(flatEs.tonicSpelling))).toBe("Eb");
  });

  it("derives and round-trips all relative major/minor keys", () => {
    for (let tonic = 0; tonic < 12; tonic += 1) {
      for (const mode of ["major", "minor"] as const satisfies readonly KeyMode[]) {
        const key = analyzeKey(tonic, mode, "sharp");
        const expected = mode === "major" ? (tonic + 9) % 12 : (tonic + 3) % 12;
        expect(key.relativeTonic).toBe(expected);
        const relative = successValue(getRelativeKey(key));
        expect(relative.relativeTonic).toBe(tonic);
        expect(relative.mode).not.toBe(mode);
      }
    }
  });

  it("spells E-sharp and B-sharp correctly inside key context", () => {
    const cSharp = analyzeKey(1, "major", "sharp");
    const fSharp = analyzeKey(6, "major", "sharp");
    expect(spellPitchClass(5, "flat", cSharp)).toEqual({
      letter: "E",
      accidental: "sharp",
    });
    expect(spellPitchClass(0, "flat", cSharp)).toEqual({
      letter: "B",
      accidental: "sharp",
    });
    expect(spellPitchClass(5, "flat", fSharp)).toEqual({
      letter: "E",
      accidental: "sharp",
    });
  });

  it("returns stable safe-analysis errors for invalid values", () => {
    expect(analyzeKeySafely(12, "major", "sharp")).toMatchObject({
      ok: false,
      errors: [{ code: "out-of-range", field: "key.tonic" }],
    });
    expect(analyzeKeySafely(0, "dorian", "sharp")).toMatchObject({
      ok: false,
      errors: [{ code: "invalid-input", field: "key.mode" }],
    });
  });
});

describe("circle, diatonic triads, and Romans", () => {
  it("generates the twelve-key clockwise fifths order", () => {
    const circle = successValue(getCircleOfFifths("flat"));
    expect(CIRCLE_OF_FIFTHS_PITCH_CLASSES).toEqual([
      0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5,
    ]);
    expect(circle.map((entry) => entry.major.tonic)).toEqual([
      0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5,
    ]);
    expect(circle.map((entry) => entry.minor.tonic)).toEqual([
      9, 4, 11, 6, 1, 8, 3, 10, 5, 0, 7, 2,
    ]);
    expect(circle).toHaveLength(12);
  });

  it("builds C major triads and Roman numerals from scale-degree stacking", () => {
    const cMajor = analyzeKey(0, "major", "sharp");
    expect(
      cMajor.diatonicChords.map(({ chord, romanNumeral }) => [
        chord.root,
        chord.quality,
        romanNumeral,
      ]),
    ).toEqual([
      [0, "maj", "I"],
      [2, "min", "ii"],
      [4, "min", "iii"],
      [5, "maj", "IV"],
      [7, "maj", "V"],
      [9, "min", "vi"],
      [11, "dim", "vii-dim"],
    ]);
  });

  it("builds A natural-minor triads and Roman numerals", () => {
    const aMinor = analyzeKey(9, "minor", "flat");
    expect(
      aMinor.diatonicChords.map(({ chord, romanNumeral }) => [
        chord.root,
        chord.quality,
        romanNumeral,
      ]),
    ).toEqual([
      [9, "min", "i"],
      [11, "dim", "ii-dim"],
      [0, "maj", "III"],
      [2, "min", "iv"],
      [4, "min", "v"],
      [5, "maj", "VI"],
      [7, "maj", "VII"],
    ]);
  });

  it("finds chord interpretation only for a diatonic triad", () => {
    const cMajor = analyzeKey(0, "major", "sharp");
    expect(
      successValue(getRomanNumeral({ id: "amin", root: 9, quality: "min" }, cMajor)),
    ).toBe("vi");
    expect(
      getRomanNumeral({ id: "ab", root: 8, quality: "maj" }, cMajor),
    ).toMatchObject({
      ok: false,
      errors: [{ code: "no-result", field: "chord.romanNumeral" }],
    });
  });
});

describe("progression templates", () => {
  it("provides the three supported authored templates", () => {
    expect(PROGRESSION_TEMPLATES.map((template) => template.id)).toEqual([
      "I-V-vi-IV",
      "ii-V-I",
      "12-bar-blues",
    ]);
    expect(successValue(getProgressionTemplate("i-v-vi-iv")).id).toBe("I-V-vi-IV");
  });

  it("expands I-V-vi-IV and ii-V-I in a selected key", () => {
    const cMajor = analyzeKey(0, "major", "sharp");
    const common = successValue(expandProgressionTemplate("I-V-vi-IV", cMajor));
    const jazz = successValue(generateProgressionTemplate(cMajor, "ii-V-I"));

    expect(common.map((chord) => [chord.root, chord.quality])).toEqual([
      [0, "maj"],
      [7, "maj"],
      [9, "min"],
      [5, "maj"],
    ]);
    expect(jazz.map((chord) => [chord.root, chord.quality])).toEqual([
      [2, "min"],
      [7, "maj"],
      [0, "maj"],
    ]);
  });

  it("expands the complete twelve-bar blues with unique step identifiers", () => {
    const aMinor = analyzeKey(9, "minor", "flat");
    const values = successValue(expandProgressionTemplate("12-bar-blues", aMinor));
    expect(values).toHaveLength(12);
    expect(values.map((chord) => [chord.root, chord.quality])).toEqual([
      [9, "7"],
      [9, "7"],
      [9, "7"],
      [9, "7"],
      [2, "7"],
      [2, "7"],
      [9, "7"],
      [9, "7"],
      [4, "7"],
      [2, "7"],
      [9, "7"],
      [4, "7"],
    ]);
    expect(new Set(values.map((chord) => chord.id)).size).toBe(12);
  });

  it("does not silently downgrade an unsupported template", () => {
    expect(
      expandProgressionTemplate("jazz-turnaround", analyzeKey(0, "major", "sharp")),
    ).toMatchObject({
      ok: false,
      errors: [
        {
          code: "unsupported-definition",
          field: "template.id",
        },
      ],
    });
  });
});

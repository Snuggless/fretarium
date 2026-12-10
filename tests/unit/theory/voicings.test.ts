import { describe, expect, it } from "vitest";

import {
  CHORD_QUALITIES,
  DADGAD_TUNING,
  DEFAULT_VOICING_CONSTRAINTS,
  DROP_D_TUNING,
  STANDARD_TUNING,
  generateChordVoicings,
  getChordQuality,
  solveChordFingering,
  type ChordSpec,
  type ChordVoicing,
  type FretboardContext,
  type StringAction,
  type TheoryResult,
  type VoicingConstraints,
} from "@/lib/theory";

const FULL_NECK: FretboardContext = {
  tuning: STANDARD_TUNING,
  capoFret: 0,
  handedness: "right",
  maxFret: 24,
  accidentalPreference: "sharp",
};

function successValue<T>(result: TheoryResult<T>): T {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.errors));
  }
  return result.value;
}

function chord(
  root: number,
  quality: ChordSpec["quality"],
  id = `${root}-${quality}`,
): ChordSpec {
  return { id, root, quality };
}

function actions(value: ChordVoicing): readonly (number | "x")[] {
  return value.strings.map((action) =>
    action.kind === "muted" ? "x" : action.physicalFret,
  );
}

function shapeExists(
  values: readonly ChordVoicing[],
  shape: readonly (number | "x")[],
): ChordVoicing {
  const found = values.find(
    (candidate) =>
      candidate.strings.length === shape.length &&
      candidate.strings.every(
        (action, index) =>
          (action.kind === "muted" ? "x" : action.physicalFret) === shape[index],
      ),
  );
  expect(found, `Missing shape ${shape.join(",")}`).toBeDefined();
  return found as ChordVoicing;
}

describe("authored chord-quality catalog", () => {
  it("contains every CHD-001 quality with stable required intervals", () => {
    expect(CHORD_QUALITIES.map((quality) => quality.id)).toEqual([
      "maj",
      "min",
      "5",
      "7",
      "maj7",
      "m7",
      "dim",
      "dim7",
      "m7b5",
      "aug",
      "sus2",
      "sus4",
      "add9",
      "6",
      "m6",
      "9",
      "maj9",
      "m9",
    ]);
    expect(successValue(getChordQuality("9"))).toMatchObject({
      intervals: [0, 4, 7, 10, 14],
      requiredIntervals: [0, 4, 10, 14],
    });
    expect(successValue(getChordQuality("m9")).requiredIntervals).toEqual([
      0, 3, 10, 14,
    ]);
  });

  it.each([
    ["maj", [0, 4, 7], [0, 4, 7]],
    ["min", [0, 3, 7], [0, 3, 7]],
    ["5", [0, 7], [0, 7]],
    ["7", [0, 4, 7, 10], [0, 4, 10]],
    ["maj7", [0, 4, 7, 11], [0, 4, 11]],
    ["m7", [0, 3, 7, 10], [0, 3, 10]],
    ["dim", [0, 3, 6], [0, 3, 6]],
    ["dim7", [0, 3, 6, 9], [0, 3, 6, 9]],
    ["m7b5", [0, 3, 6, 10], [0, 3, 6, 10]],
    ["aug", [0, 4, 8], [0, 4, 8]],
    ["sus2", [0, 2, 7], [0, 2, 7]],
    ["sus4", [0, 5, 7], [0, 5, 7]],
    ["add9", [0, 4, 7, 14], [0, 4, 14]],
    ["6", [0, 4, 7, 9], [0, 4, 7, 9]],
    ["m6", [0, 3, 7, 9], [0, 3, 7, 9]],
    ["9", [0, 4, 7, 10, 14], [0, 4, 10, 14]],
    ["maj9", [0, 4, 7, 11, 14], [0, 4, 11, 14]],
    ["m9", [0, 3, 7, 10, 14], [0, 3, 10, 14]],
  ] as const)(
    "authors the %s chord formula and required identity",
    (id, intervals, requiredIntervals) => {
      expect(successValue(getChordQuality(id))).toMatchObject({
        intervals,
        requiredIntervals,
      });
    },
  );

  it("does not silently replace an unsupported quality", () => {
    expect(getChordQuality("major")).toMatchObject({
      ok: false,
      errors: [
        {
          code: "unsupported-definition",
          field: "chord.quality",
        },
      ],
    });
  });
});

describe("exact monotonic and barre fingering", () => {
  const raw = (frets: readonly (number | "x")[]): readonly StringAction[] =>
    frets.map((fret) =>
      fret === "x"
        ? Object.freeze({ kind: "muted" as const })
        : Object.freeze({
            kind: "note" as const,
            physicalFret: fret,
            finger: 0 as const,
          }),
    );

  it("assigns open-position C major fingers by fret, not string crossing", () => {
    const result = successValue(solveChordFingering(raw(["x", 3, 2, 0, 1, 0]), 0));
    expect(
      result.strings.map((action) => action.kind === "note" && action.finger),
    ).toEqual([false, 3, 2, 0, 1, 0]);
    expect(result.barre).toBeUndefined();
    expect(result.fingersUsed).toBe(3);
  });

  it("solves standard full and partial barres behind higher frets", () => {
    const fMajor = successValue(solveChordFingering(raw([1, 3, 3, 2, 1, 1]), 0));
    expect(fMajor.barre).toEqual({
      fret: 1,
      fromPhysicalString: 0,
      toPhysicalString: 5,
      finger: 1,
    });
    expect(fMajor.fingersUsed).toBe(4);

    const bMinor = successValue(solveChordFingering(raw(["x", 2, 4, 4, 3, 2]), 0));
    expect(bMinor.barre).toEqual({
      fret: 2,
      fromPhysicalString: 1,
      toPhysicalString: 5,
      finger: 1,
    });
    expect(bMinor.fingersUsed).toBe(4);
  });

  it("returns no result when five independent fretted notes exceed fingers", () => {
    expect(solveChordFingering(raw(["x", 1, 2, 3, 4, 5]), 0)).toMatchObject({
      ok: false,
      errors: [{ code: "no-result", field: "fingering" }],
    });
  });
});

describe("exhaustive chord voicing generation", () => {
  it("finds open major/minor shapes and physical capo-shifted shapes", () => {
    const eMajor = successValue(
      generateChordVoicings(chord(4, "maj"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
      }),
    );
    shapeExists(eMajor, [0, 2, 2, 1, 0, 0]);

    const aMinor = successValue(
      generateChordVoicings(chord(9, "min"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
      }),
    );
    shapeExists(aMinor, [0, 0, 2, 2, 1, 0]);

    const fMajor = successValue(
      generateChordVoicings(chord(5, "maj"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
      }),
    );
    shapeExists(fMajor, [1, 3, 3, 2, 1, 1]);

    const bMinor = successValue(
      generateChordVoicings(chord(11, "min"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
      }),
    );
    shapeExists(bMinor, ["x", 2, 4, 4, 3, 2]);

    const capo = {
      ...FULL_NECK,
      capoFret: 2,
    };
    const dShapeUnderCapo = successValue(
      generateChordVoicings(chord(2, "maj", "capo-d"), capo, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 6,
      }),
    );
    const found = shapeExists(dShapeUnderCapo, ["x", 5, 4, 2, 3, 2]);
    expect(found.openStrings).toBe(2);
    expect(found.strings[3]).toEqual({
      kind: "note",
      physicalFret: 2,
      finger: 0,
    });
  });

  it("supports Drop D and DADGAD without a copied shape table", () => {
    const dMajorDropD = successValue(
      generateChordVoicings(
        chord(2, "maj", "drop-d-d"),
        { ...FULL_NECK, tuning: DROP_D_TUNING, maxFret: 5 },
        {
          ...DEFAULT_VOICING_CONSTRAINTS,
          maxFret: 5,
        },
      ),
    );
    shapeExists(dMajorDropD, [0, 0, 0, 2, 3, 2]);

    const dMajorDadgad = successValue(
      generateChordVoicings(
        chord(2, "maj", "dadgad-d"),
        { ...FULL_NECK, tuning: DADGAD_TUNING, maxFret: 5 },
        {
          ...DEFAULT_VOICING_CONSTRAINTS,
          maxFret: 5,
        },
      ),
    );
    shapeExists(dMajorDadgad, [0, 0, 0, 2, "x", 4]);
  });

  it("permits an omitted extended fifth only when all required tones occur", () => {
    const ninths = successValue(
      generateChordVoicings(chord(0, "9"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
        minimumSoundedStrings: 4,
      }),
    );
    const withoutFifth = ninths.find((voicing) => !voicing.pitchClasses.includes(7));
    expect(withoutFifth).toBeDefined();
    for (const pitchClass of [0, 4, 10, 2]) {
      expect(withoutFifth?.pitchClasses).toContain(pitchClass);
    }
  });

  it("keeps inversions and muted-string positions structurally distinct", () => {
    const values = successValue(
      generateChordVoicings(chord(9, "maj"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
      }),
    );
    const rootPosition = shapeExists(values, ["x", 0, 2, 2, 2, 0]);
    const inverted = shapeExists(values, [0, 0, 2, 2, 2, 0]);
    expect(rootPosition.bassPitchClass).toBe(9);
    expect(inverted.bassPitchClass).toBe(4);
    expect(new Set(values.map((value) => actions(value).join("."))).size).toBe(
      values.length,
    );
  });

  it("validates every accepted shape and remains exhaustive, deduped, and sorted", () => {
    const context = { ...FULL_NECK, handedness: "left" as const };
    const values = successValue(
      generateChordVoicings(chord(4, "maj", "complete-e"), context, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 12,
      }),
    );
    const unique = new Set(values.map((value) => value.id));
    expect(unique.size).toBe(values.length);
    expect(values).toEqual(
      [...values].sort(
        (first, second) =>
          first.difficulty.score - second.difficulty.score ||
          first.baseFret - second.baseFret ||
          actions(first)
            .map((value) => (value === "x" ? "x" : value.toString(36)))
            .join(".")
            .localeCompare(
              actions(second)
                .map((value) => (value === "x" ? "x" : value.toString(36)))
                .join("."),
            ),
      ),
    );

    for (const voicing of values) {
      expect(voicing.strings).toHaveLength(6);
      expect(voicing.soundedStrings).toBeGreaterThanOrEqual(3);
      expect(voicing.soundedStrings).toBe(
        voicing.strings.filter((action) => action.kind === "note").length,
      );
      expect(voicing.fretSpan).toBeLessThanOrEqual(4);
      expect(voicing.highestFret).toBeLessThanOrEqual(12);
      expect([...voicing.pitchClasses].sort((first, second) => first - second)).toEqual(
        [...new Set(voicing.pitchClasses)].sort((first, second) => first - second),
      );
      expect(voicing.pitchClasses.every((pitch) => [4, 8, 11].includes(pitch))).toBe(
        true,
      );
      for (const pitch of [4, 8, 11]) {
        expect(voicing.pitchClasses).toContain(pitch);
      }
      const fingers = new Set(
        voicing.strings.flatMap((action) =>
          action.kind === "note" && action.finger > 0 ? [action.finger] : [],
        ),
      );
      expect(fingers.size).toBeLessThanOrEqual(4);
      if (voicing.barre !== undefined) {
        expect(voicing.barre.toPhysicalString).toBeGreaterThan(
          voicing.barre.fromPhysicalString,
        );
        const barred = voicing.strings.slice(
          voicing.barre.fromPhysicalString,
          voicing.barre.toPhysicalString + 1,
        );
        expect(barred.every((action) => action.kind === "note")).toBe(true);
        expect(
          barred.filter(
            (action) =>
              action.kind === "note" && action.physicalFret === voicing.barre?.fret,
          ).length,
        ).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("is immune to handedness and does not mutate caller data", () => {
    const rightContext = {
      ...structuredClone(FULL_NECK),
      tuning: structuredClone(STANDARD_TUNING),
    };
    const leftContext = { ...rightContext, handedness: "left" as const };
    const before = JSON.stringify({ chord: chord(0, "maj"), rightContext });
    const right = successValue(
      generateChordVoicings(chord(0, "maj"), rightContext, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
      }),
    );
    const left = successValue(
      generateChordVoicings(chord(0, "maj"), leftContext, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 5,
      }),
    );

    expect(left.map(actions)).toEqual(right.map(actions));
    expect(JSON.stringify({ chord: chord(0, "maj"), rightContext })).toBe(before);
    expect(Object.isFrozen(right)).toBe(true);
    expect(Object.isFrozen(right[0])).toBe(true);
    expect(Object.isFrozen(right[0]?.strings)).toBe(true);
  });

  it("returns explicit errors for invalid constraints and no-result fixtures", () => {
    expect(
      generateChordVoicings(chord(0, "maj"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFret: 0,
        minimumSoundedStrings: 6,
      }),
    ).toMatchObject({
      ok: false,
      errors: [{ code: "no-result", field: "voicings" }],
    });
    expect(
      generateChordVoicings(chord(0, "maj"), FULL_NECK, {
        ...DEFAULT_VOICING_CONSTRAINTS,
        maxFretSpan: 5,
      } as VoicingConstraints),
    ).toMatchObject({
      ok: false,
      errors: [{ code: "out-of-range", field: "constraints.maxFretSpan" }],
    });
  });

  it("benchmarks uncached bounded searches below the 50 ms p95 gate", () => {
    const samples: number[] = [];
    for (let root = 0; root < 8; root += 1) {
      const started = performance.now();
      const result = generateChordVoicings(
        chord(root, "maj", `benchmark-${root}`),
        FULL_NECK,
        {
          ...DEFAULT_VOICING_CONSTRAINTS,
          maxFret: 10,
        },
      );
      samples.push(performance.now() - started);
      expect(result.ok).toBe(true);
    }
    samples.sort((first, second) => first - second);
    const p95 = samples[Math.ceil(samples.length * 0.95) - 1] ?? Infinity;
    expect(p95).toBeLessThan(50);
  });

  it("records complete full-neck fixture counts without truncation", () => {
    const fixtures = [
      ["C-major", chord(0, "maj", "count-c-major")],
      ["E-minor", chord(4, "min", "count-e-minor")],
      ["C9", chord(0, "9", "count-c9")],
    ] as const;
    const counts = Object.fromEntries(
      fixtures.map(([name, spec]) => [
        name,
        successValue(generateChordVoicings(spec, FULL_NECK)).length,
      ]),
    );

    expect(counts).toEqual({
      "C-major": 1430,
      "E-minor": 2097,
      C9: 1512,
    });
    expect(Math.min(...Object.values(counts))).toBeGreaterThan(0);
  });
});

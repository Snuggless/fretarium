import {
  PROGRESSION_TEMPLATES,
  analyzeKey,
  expandProgressionTemplate,
  getRomanNumeral,
  parseNote,
} from "@/lib/theory";
import type {
  AccidentalPreference,
  ChordSpec,
  KeyAnalysis,
  KeyMode,
  PitchClass,
  TheoryResult,
} from "@/lib/theory";

export function createKeyAnalysis(
  tonic: PitchClass,
  mode: KeyMode,
  preference: AccidentalPreference,
): KeyAnalysis {
  return analyzeKey(tonic, mode, preference);
}

export function expandTemplateForKey(
  templateId: string,
  key: KeyAnalysis,
): TheoryResult<readonly ChordSpec[]> {
  return expandProgressionTemplate(templateId, key);
}

export interface ProgressionLaunchQuery {
  readonly keyRoot: PitchClass;
  readonly mode: KeyMode;
  readonly templateId: string;
  readonly accidentalPreference?: AccidentalPreference;
}

export function parseProgressionLaunchQuery(
  search: string,
): TheoryResult<ProgressionLaunchQuery | undefined> {
  const parameters = new URLSearchParams(search);
  if (
    !parameters.has("key") &&
    !parameters.has("mode") &&
    !parameters.has("template")
  ) {
    return { ok: true, value: undefined };
  }

  const key = parseNote(parameters.get("key") ?? "C");
  if (!key.ok) {
    return {
      ok: false,
      errors: key.errors.map((error) => ({
        ...error,
        field: "query.key",
      })),
    };
  }
  const mode = parameters.get("mode") ?? "major";
  if (mode !== "major" && mode !== "minor") {
    return {
      ok: false,
      errors: [
        {
          code: "invalid-input",
          field: "query.mode",
          message: "Mode must be major or minor.",
        },
      ],
    };
  }
  const templateId = parameters.get("template") ?? "I-V-vi-IV";
  if (!PROGRESSION_TEMPLATES.some((template) => template.id === templateId)) {
    return {
      ok: false,
      errors: [
        {
          code: "unsupported-definition",
          field: "query.template",
          message: "Unsupported progression template.",
        },
      ],
    };
  }

  return {
    ok: true,
    value: {
      keyRoot: key.value.pitchClass,
      mode,
      templateId,
      ...(key.value.spelling.accidental === "natural"
        ? {}
        : { accidentalPreference: key.value.spelling.accidental }),
    },
  };
}

export function romanNumeralForChord(
  chord: ChordSpec,
  key: KeyAnalysis,
): string | undefined {
  const result = getRomanNumeral(chord, key);
  if (result.ok) {
    return result.value;
  }

  const degree = key.diatonicChords.find((entry) => entry.chord.root === chord.root);
  if (degree === undefined) {
    return undefined;
  }
  const base = degree.romanNumeral.replace("-dim", "");
  const suffix: Readonly<Record<string, string>> = {
    maj: base.toUpperCase(),
    min: base.toLowerCase(),
    "5": `${base}5`,
    "7": `${base}7`,
    maj7: `${base}maj7`,
    m7: `${base.toLowerCase()}7`,
    dim: `${base.toLowerCase()}°`,
    dim7: `${base.toLowerCase()}°7`,
    m7b5: `${base.toLowerCase()}ø7`,
    aug: `${base}+`,
    sus2: `${base}sus2`,
    sus4: `${base}sus4`,
    add9: `${base}add9`,
    "6": `${base}6`,
    m6: `${base.toLowerCase()}6`,
    "9": `${base}9`,
    maj9: `${base}maj9`,
    m9: `${base.toLowerCase()}9`,
  };
  return suffix[chord.quality];
}

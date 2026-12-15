import { describe, expect, it } from "vitest";

import {
  buildProgressionTemplateHref,
  buildScaleHref,
  formatNoteName,
} from "@/lib/key-explorer";
import {
  PROGRESSION_TEMPLATES,
  getCircleOfFifths,
  type KeyMode,
  type PitchClass,
  type TheoryResult,
} from "@/lib/theory";

function successValue<T>(result: TheoryResult<T>): T {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(JSON.stringify(result.errors));
  }
  return result.value;
}

function destinationUrl(href: string): URL {
  const url = new URL(href, "https://fretarium.test/");
  expect(url.origin).toBe("https://fretarium.test");
  expect(url.pathname).toMatch(/^\/(?:[A-Za-z0-9._~-]+\/)*(?:chords|scales)\/$/u);
  expect(href).not.toContain("../");
  return url;
}

describe("key destination links", () => {
  for (const preference of ["sharp", "flat"] as const) {
    it(`builds validated progression and scale destinations for all ${preference} keys`, () => {
      const circle = successValue(getCircleOfFifths(preference));

      for (const entry of circle) {
        for (const mode of ["major", "minor"] as const satisfies readonly KeyMode[]) {
          const key = mode === "major" ? entry.major : entry.minor;
          const selection = {
            tonic: key.tonic,
            mode,
            preference,
          };
          const expectedNote = formatNoteName(key.tonicSpelling);

          for (const template of PROGRESSION_TEMPLATES) {
            const result = successValue(
              buildProgressionTemplateHref(selection, template.id),
            );
            const url = destinationUrl(result);
            expect(url.pathname).toMatch(/\/chords\/$/u);
            expect(url.searchParams.get("key")).toBe(expectedNote);
            expect(url.searchParams.get("mode")).toBe(mode);
            expect(url.searchParams.get("template")).toBe(template.id);
          }

          const scale = destinationUrl(successValue(buildScaleHref(selection)));
          expect(scale.pathname).toMatch(/\/scales\/$/u);
          expect(scale.searchParams.get("scale")).toBe(
            mode === "major" ? "major" : "natural-minor",
          );
          expect(scale.searchParams.get("root")).toBe(expectedNote);
          expect(scale.searchParams.get("v")).toBe("2");
          expect(scale.searchParams.get("view")).toBe("position");
          expect(scale.searchParams.get("system")).toBe("caged");
          expect(scale.searchParams.get("position")).toBe("C");
          expect(scale.searchParams.get("label")).toBe("degree");
        }
      }
    });
  }

  it("encodes accidental spelling without treating it as a fragment", () => {
    const href = successValue(
      buildProgressionTemplateHref(
        { tonic: 1 as PitchClass, mode: "major", preference: "sharp" },
        "I-V-vi-IV",
      ),
    );

    expect(href).toContain("key=C%23");
    expect(destinationUrl(href).searchParams.get("key")).toBe("C#");
  });

  it("rejects unsupported templates and invalid key selections", () => {
    const invalidTemplate = buildProgressionTemplateHref(
      { tonic: 0 as PitchClass, mode: "major", preference: "sharp" },
      "../../settings/",
    );
    expect(invalidTemplate).toMatchObject({
      ok: false,
      errors: [{ field: "template.id", code: "unsupported-definition" }],
    });

    const invalidKey = buildScaleHref({
      tonic: 12 as PitchClass,
      mode: "major",
      preference: "sharp",
    });
    expect(invalidKey).toMatchObject({
      ok: false,
      errors: [{ field: "key.tonic", code: "out-of-range" }],
    });
  });
});

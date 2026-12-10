import { describe, expect, it } from "vitest";

import {
  buildScaleSharePath,
  buildScaleShareUrl,
  parseScaleQuery,
  SCALE_VIEW_DEFAULTS,
  serializeScaleQuery,
  visibleRootToken,
} from "@/lib/scales-view/query";

describe("scale deep-link query", () => {
  it("uses the documented safe defaults without inventing a warning", () => {
    const parsed = parseScaleQuery("");

    expect(parsed.state).toEqual(SCALE_VIEW_DEFAULTS);
    expect(parsed.issues).toEqual([]);
  });

  it("round-trips every supported route field", () => {
    const state = {
      scaleId: "harmonic-minor",
      rootPitchClass: 8,
      view: "whole" as const,
      position: 6,
      labelMode: "interval" as const,
      highlightRoots: false,
      showNonScale: true,
    };
    const query = serializeScaleQuery(state, "flat");
    const parsed = parseScaleQuery(query);

    expect(query).toContain("root=Ab");
    expect(parsed).toEqual({ state, issues: [] });
  });

  it.each([
    [0, "sharp", "C", "C"],
    [1, "sharp", "C♯", "C%23"],
    [1, "flat", "D♭", "Db"],
    [3, "flat", "E♭", "Eb"],
    [6, "sharp", "F♯", "F%23"],
    [10, "flat", "B♭", "Bb"],
    [11, "sharp", "B", "B"],
  ] as const)(
    "maps pitch %s with %s spelling to %s and %s",
    (pitchClass, preference, visible, encoded) => {
      const state = { ...SCALE_VIEW_DEFAULTS, rootPitchClass: pitchClass };
      const query = serializeScaleQuery(state, preference);

      expect(visibleRootToken(pitchClass, preference)).toBe(visible);
      expect(query).toContain(`root=${encoded}`);
      expect(parseScaleQuery(query).state.rootPitchClass).toBe(pitchClass);
    },
  );

  it("keeps valid fields while invalid fields fall back independently", () => {
    const parsed = parseScaleQuery(
      "?scale=major&root=H&view=whole&position=99&label=degree",
    );

    expect(parsed.state).toMatchObject({
      scaleId: "major",
      rootPitchClass: SCALE_VIEW_DEFAULTS.rootPitchClass,
      view: "whole",
      position: 1,
      labelMode: "degree",
    });
    expect(parsed.issues).toEqual(
      expect.arrayContaining([
        { field: "root", code: "unsupported" },
        { field: "position", code: "out-of-range" },
      ]),
    );
  });

  it("flags duplicate and extra values without retaining untrusted text", () => {
    const malicious = "%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E";
    const parsed = parseScaleQuery(
      `?scale=major&scale=minor&root=${malicious}&unexpected=anything`,
    );
    const safeIssues = JSON.stringify(parsed.issues);

    expect(parsed.state.scaleId).toBe(SCALE_VIEW_DEFAULTS.scaleId);
    expect(parsed.issues).toEqual(
      expect.arrayContaining([
        { field: "scale", code: "duplicate" },
        { field: "root", code: "unsupported" },
        { field: "unknown", code: "unsupported" },
      ]),
    );
    expect(safeIssues).not.toContain("img");
    expect(safeIssues).not.toContain("alert");
    expect(safeIssues).not.toContain("anything");
  });

  it("accepts documented aliases and serializes one canonical spelling", () => {
    const parsed = parseScaleQuery(
      "?scale=minor-pentatonic&root=C%23&view=numbered&position=2&label=degrees&rootHighlight=false&outside=show",
    );

    expect(parsed.issues).toEqual([]);
    expect(parsed.state).toMatchObject({
      rootPitchClass: 1,
      view: "position",
      position: 2,
      labelMode: "degree",
      highlightRoots: false,
      showNonScale: true,
    });
    expect(serializeScaleQuery(parsed.state, "sharp")).toContain(
      "roots=off&nonScale=on",
    );
  });

  it("serializes a full URL under a safe static base path", () => {
    const url = buildScaleShareUrl(
      SCALE_VIEW_DEFAULTS,
      "sharp",
      "https://example.test",
      "/fretarium",
    );
    const parsed = new URL(url);

    expect(parsed.origin).toBe("https://example.test");
    expect(parsed.pathname).toBe("/fretarium/scales/");
    expect(parsed.hash).toBe("");
    expect(parseScaleQuery(parsed.search).issues).toEqual([]);
  });

  it("builds a relative path from the configured application base path", () => {
    const path = buildScaleSharePath(SCALE_VIEW_DEFAULTS, "sharp");

    expect(path).toMatch(/\/scales\/\?scale=minor-pentatonic/u);
    expect(() => new URL(`https://example.test${path}`)).not.toThrow();
  });
});

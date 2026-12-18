import { describe, expect, it } from "vitest";

import {
  buildScaleSharePath,
  buildScaleShareUrl,
  parseScaleQuery,
  parseScaleQueryPreference,
  SCALE_VIEW_DEFAULTS,
  serializeScaleQuery,
  visibleRootToken,
} from "@/lib/scales-view/query";

describe("scale deep-link query", () => {
  it("infers a launch-only preference from an accidental in the root spelling", () => {
    expect(parseScaleQueryPreference("?root=C%23")).toBe("sharp");
    expect(parseScaleQueryPreference("?root=D%E2%99%AD")).toBe("flat");
    expect(parseScaleQueryPreference("?root=C")).toBeUndefined();
    expect(parseScaleQueryPreference("?root=H")).toBeUndefined();
  });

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
      positionSystem: "3nps" as const,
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

  it("serializes current pattern links with an explicit version and system", () => {
    const state = {
      ...SCALE_VIEW_DEFAULTS,
      scaleId: "major",
      rootPitchClass: 2,
      positionSystem: "3nps" as const,
      position: 7,
    };
    const query = serializeScaleQuery(state, "sharp");

    expect(query).toContain("v=2");
    expect(query).toContain("system=3nps");
    expect(query).toContain("position=7");
    expect(parseScaleQuery(query)).toEqual({ state, issues: [] });
  });

  it("maps transitional five-shape links to the equivalent CAGED shape", () => {
    const parsed = parseScaleQuery(
      "?v=2&scale=major&root=F%23&view=position&system=five-shape&position=5",
    );

    expect(parsed.state).toMatchObject({
      scaleId: "major",
      positionSystem: "caged",
      position: "D",
    });

    expect(parsed.issues).toContainEqual({
      field: "system",
      code: "migrated",
    });
  });

  it("resets transitional non-modal shape links to 3NPS", () => {
    const parsed = parseScaleQuery(
      "?v=2&scale=harmonic-minor&root=A&view=position&system=five-shape&position=4",
    );

    expect(parsed.state).toMatchObject({
      positionSystem: "3nps",
      position: 1,
    });
    expect(parsed.issues).toContainEqual({
      field: "system",
      code: "migrated",
    });
  });

  it("removes old position-only major-scale degree windows visibly", () => {
    const parsed = parseScaleQuery("?scale=major&root=D&view=position&position=7");

    expect(parsed.state).toMatchObject({
      scaleId: "major",
      positionSystem: "caged",
      position: "C",
    });

    expect(parsed.issues).toContainEqual({
      field: "position",
      code: "removed",
    });
  });

  it("removes explicit seven-note degree-window links", () => {
    const parsed = parseScaleQuery(
      "?v=2&scale=major&root=D&view=position&system=degree-per-position&position=5",
    );

    expect(parsed.state).toMatchObject({
      positionSystem: "caged",
      position: "C",
    });
    expect(parsed.issues).toContainEqual({
      field: "system",
      code: "removed",
    });
  });

  it("removes unknown-version seven-note legacy links visibly", () => {
    const parsed = parseScaleQuery("?v=1&scale=major&root=D&view=position&position=7");

    expect(parsed.state).toMatchObject({
      scaleId: "major",
      positionSystem: "caged",
      position: "C",
    });
    expect(parsed.issues).toEqual(
      expect.arrayContaining([
        { field: "version", code: "unsupported" },
        { field: "position", code: "removed" },
      ]),
    );
  });

  it("round-trips stable CAGED shape identifiers", () => {
    const state = {
      ...SCALE_VIEW_DEFAULTS,
      scaleId: "major",
      rootPitchClass: 7,
      positionSystem: "caged" as const,
      position: "G" as const,
    };

    expect(parseScaleQuery(serializeScaleQuery(state, "sharp"))).toEqual({
      state,
      issues: [],
    });
  });

  it("keeps six-note degree-position links as a current system", () => {
    const state = {
      ...SCALE_VIEW_DEFAULTS,
      scaleId: "whole-tone",
      positionSystem: "degree-per-position" as const,
      position: 6,
    };

    expect(parseScaleQuery(serializeScaleQuery(state, "sharp"))).toEqual({
      state,
      issues: [],
    });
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
      positionSystem: "caged",
      position: "C",
      labelMode: "degree",
    });
    expect(parsed.issues).toEqual(
      expect.arrayContaining([
        { field: "root", code: "unsupported" },
        { field: "position", code: "removed" },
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

    expect(path).toMatch(
      /\/scales\/\?v=2&scale=minor-pentatonic&root=A&view=position&system=five-box/u,
    );
    expect(() => new URL(`https://example.test${path}`)).not.toThrow();
  });
});

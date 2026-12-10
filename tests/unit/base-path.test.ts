import { describe, expect, it } from "vitest";

import { appPath, assetPath, normalizeBasePath } from "@/lib/base-path";

describe("static base paths", () => {
  it.each([
    [undefined, ""],
    ["", ""],
    ["/", ""],
    ["fretarium", "/fretarium"],
    ["/fretarium/", "/fretarium"],
    [" /fretarium/ ", "/fretarium"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizeBasePath(input)).toBe(expected);
  });

  it.each([
    "//fretarium//nested",
    "../fretarium",
    "/fretarium?preview=true",
    "/fretarium\\nested",
    "https://example.com",
  ])("rejects unsafe input %s", (input) => {
    expect(() => normalizeBasePath(input)).toThrow("NEXT_PUBLIC_BASE_PATH");
  });

  it("builds route and asset paths from the current build value", () => {
    expect(appPath("/")).toMatch(/\/$/);
    expect(assetPath("manifest.webmanifest")).toMatch(/manifest\.webmanifest$/);
  });
});

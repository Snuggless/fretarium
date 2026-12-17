import { describe, expect, it, vi } from "vitest";

import {
  shareWebPayload,
  supportsWebShare,
  type WebSharePayload,
} from "@/lib/sharing/web-share";

const payload: WebSharePayload = {
  title: "A Minor pentatonic",
  text: "Explore A Minor pentatonic on the fretboard.",
  url: "https://fretarium.com/scales/?v=2&scale=minor-pentatonic&root=A",
};

describe("web share adapter", () => {
  it("requires a native share function", () => {
    expect(supportsWebShare(payload, {})).toBe(false);
  });

  it("uses optional canShare and hides false or thrown support", () => {
    const share = vi.fn().mockResolvedValue(undefined);

    expect(supportsWebShare(payload, { share })).toBe(true);
    expect(
      supportsWebShare(payload, {
        share,
        canShare: vi.fn().mockReturnValue(false),
      }),
    ).toBe(false);
    expect(
      supportsWebShare(payload, {
        share,
        canShare: vi.fn(() => {
          throw new Error("Unavailable");
        }),
      }),
    ).toBe(false);
  });

  it("passes the exact payload to native support detection", () => {
    const canShare = vi.fn().mockReturnValue(true);
    const share = vi.fn().mockResolvedValue(undefined);

    expect(supportsWebShare(payload, { share, canShare })).toBe(true);
    expect(canShare).toHaveBeenCalledWith(payload);
  });

  it("reports a resolved native share", async () => {
    const share = vi.fn().mockResolvedValue(undefined);

    await expect(shareWebPayload(payload, { share })).resolves.toBe("shared");
    expect(share).toHaveBeenCalledWith(payload);
  });

  it("classifies cancellation by AbortError name without relying on realm", async () => {
    const share = vi.fn().mockRejectedValue({ name: "AbortError" });

    await expect(shareWebPayload(payload, { share })).resolves.toBe("cancelled");
  });

  it("reports native failures, including a missing share function", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("Denied", "NotAllowedError"));

    await expect(shareWebPayload(payload, { share })).resolves.toBe("failed");
    await expect(shareWebPayload(payload, {})).resolves.toBe("failed");
  });
});

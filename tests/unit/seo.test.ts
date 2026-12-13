import { describe, expect, it } from "vitest";

import { createPageMetadata, SEO_IMAGE_URL, SITE_URL } from "@/lib/seo";

describe("SEO metadata", () => {
  it("uses the custom domain for page canonicals and social metadata", () => {
    const metadata = createPageMetadata({
      title: "Guitar Chords",
      description: "Build guitar chord progressions.",
      path: "/chords/",
    });

    expect(metadata.title).toBe("Guitar Chords | Fretarium");
    expect(String(metadata.alternates?.canonical)).toBe(
      "https://fretarium.com/chords/",
    );
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      siteName: "Fretarium",
      title: "Guitar Chords | Fretarium",
      description: "Build guitar chord progressions.",
    });
    expect(String(metadata.openGraph?.url)).toBe("https://fretarium.com/chords/");
    expect(metadata.twitter).toMatchObject({
      card: "summary",
      title: "Guitar Chords | Fretarium",
      description: "Build guitar chord progressions.",
    });
    expect(SITE_URL.href).toBe("https://fretarium.com/");
    expect(SEO_IMAGE_URL.href).toBe("https://fretarium.com/icons/icon-512.png");
  });

  it("marks utility routes noindex without disabling link following", () => {
    const metadata = createPageMetadata({
      title: "Settings",
      description: "Manage local app settings.",
      path: "/settings/",
      indexable: false,
    });

    expect(metadata.robots).toEqual({ index: false, follow: true });
  });
});

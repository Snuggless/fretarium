import type { Metadata } from "next";

import { STRINGS } from "@/lib/strings/en";

export const SITE_URL = new URL("https://fretarium.com/");
export const SEO_IMAGE_URL = new URL("/icons/icon-512.png", SITE_URL);

export interface PageMetadataOptions {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly indexable?: boolean;
}

export function createPageMetadata({
  title,
  description,
  path,
  indexable = true,
}: PageMetadataOptions): Metadata {
  const canonicalUrl = new URL(path, SITE_URL);
  const brandedTitle = `${title} | ${STRINGS.product.name}`;
  const socialImage = {
    url: SEO_IMAGE_URL,
    width: 512,
    height: 512,
    alt: STRINGS.seo.socialImageAlt,
  };

  return {
    title: brandedTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      siteName: STRINGS.product.name,
      locale: "en_US",
      title: brandedTitle,
      description,
      url: canonicalUrl,
      images: [socialImage],
    },
    twitter: {
      card: "summary",
      title: brandedTitle,
      description,
      images: [SEO_IMAGE_URL],
    },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
  };
}

import { writeFile } from "node:fs/promises";
import path from "node:path";

import { generateSW } from "workbox-build";

function normalizeBasePath(rawBasePath = "") {
  const raw = rawBasePath.trim();
  return raw === "" || raw === "/" ? "" : `/${raw.replace(/^\/+|\/+$/gu, "")}`;
}

export async function finalizePwa(outputDirectory) {
  const basePath = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);
  const root = `${basePath}/`;
  const manifest = {
    id: root,
    name: "Fretarium",
    short_name: "Fretarium",
    description: "Privacy-first, offline guitar theory for the modern fretboard.",
    start_url: root,
    scope: root,
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#f3ead7",
    theme_color: "#35271b",
    icons: [
      {
        src: `${basePath}/icons/icon-192.png`,
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: `${basePath}/icons/icon-512.png`,
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: `${basePath}/icons/icon.svg`,
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any maskable",
      },
    ],
  };

  await writeFile(
    path.join(outputDirectory, "manifest.webmanifest"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  await generateSW({
    swDest: path.join(outputDirectory, "sw.js"),
    globDirectory: outputDirectory,
    globPatterns: ["**/*.{css,html,js,json,png,svg,txt,webmanifest,woff,woff2}"],
    globIgnores: ["sw.js", "workbox-*.js"],
    maximumFileSizeToCacheInBytes: 5_000_000,
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    skipWaiting: false,
    navigateFallback: "offline/index.html",
    ignoreURLParametersMatching: [/.*/u],
    navigationPreload: true,
    runtimeCaching: [
      {
        urlPattern: ({ request, url }) =>
          request.mode === "navigate" && url.origin === self.location.origin,
        handler: "NetworkFirst",
        options: {
          cacheName: "fretarium-navigations",
          networkTimeoutSeconds: 3,
        },
      },
    ],
    sourcemap: false,
  });

  return { basePath };
}

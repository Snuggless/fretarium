import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";

const TEXT_EXTENSION = /\.(?:css|html|js|json|map|txt|webmanifest|xml)$/;
const INITIAL_JS_BUDGET = 250 * 1024;
const SEO_SITE_URL = "https://fretarium.com/";
const INDEXABLE_SEO_PAGES = [
  { route: "/", file: "index.html" },
  { route: "/chords/", file: "chords/index.html" },
  { route: "/scales/", file: "scales/index.html" },
  { route: "/circle/", file: "circle/index.html" },
  { route: "/trainer/", file: "trainer/index.html" },
];
const NOINDEX_SEO_PAGES = [
  { route: "/settings/", file: "settings/index.html" },
  { route: "/offline/", file: "offline/index.html" },
];

function normalizeBasePath(rawBasePath = "") {
  const raw = rawBasePath.trim();
  if (raw === "" || raw === "/") {
    return "";
  }
  return `/${raw.replace(/^\/+|\/+$/g, "")}`;
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      paths.push(...(await walk(entryPath)));
    } else {
      paths.push(entryPath);
    }
  }

  return paths;
}

function getMetaContent(html, attributeName, attributeValue) {
  const escapedValue = attributeValue.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const tag = new RegExp(
    `<meta\\b(?=[^>]*\\b${attributeName}="${escapedValue}")[^>]*>`,
    "u",
  ).exec(html)?.[0];
  return tag?.match(/\bcontent="([^"]*)"/u)?.[1];
}

function assertPageMetadata(html, route, { indexable }) {
  const expectedCanonical = new URL(route, SEO_SITE_URL).href;
  const title = html.match(/<title>([^<]*)<\/title>/u)?.[1];
  const description = getMetaContent(html, "name", "description");
  const canonicalTag = html.match(/<link\b(?=[^>]*\brel="canonical")[^>]*>/u)?.[0];
  const canonicalUrl = canonicalTag?.match(/\bhref="([^"]+)"/u)?.[1];
  const robots = getMetaContent(html, "name", "robots") ?? "";
  const openGraphTitle = getMetaContent(html, "property", "og:title");
  const openGraphDescription = getMetaContent(html, "property", "og:description");
  const openGraphUrl = getMetaContent(html, "property", "og:url");
  const openGraphImage = getMetaContent(html, "property", "og:image");
  const twitterCard = getMetaContent(html, "name", "twitter:card");
  const twitterTitle = getMetaContent(html, "name", "twitter:title");
  const twitterDescription = getMetaContent(html, "name", "twitter:description");
  const twitterImage = getMetaContent(html, "name", "twitter:image");

  if (!title || !description) {
    throw new Error(`${route} is missing its title or meta description.`);
  }
  if (canonicalUrl !== expectedCanonical) {
    throw new Error(`${route} has an unexpected canonical URL: ${canonicalUrl}.`);
  }
  if (
    openGraphTitle !== title ||
    openGraphDescription !== description ||
    openGraphUrl !== expectedCanonical ||
    !openGraphImage?.startsWith(SEO_SITE_URL)
  ) {
    throw new Error(`${route} is missing consistent Open Graph metadata.`);
  }
  if (
    twitterCard !== "summary" ||
    twitterTitle !== title ||
    twitterDescription !== description ||
    twitterImage !== openGraphImage
  ) {
    throw new Error(`${route} is missing consistent X card metadata.`);
  }
  if (indexable && robots.includes("noindex")) {
    throw new Error(`${route} is unexpectedly marked noindex.`);
  }
  if (!indexable && !robots.includes("noindex")) {
    throw new Error(`${route} must be marked noindex.`);
  }

  return { title, description };
}

async function verifySeoArtifacts(outputDirectory) {
  const robots = await readFile(path.join(outputDirectory, "robots.txt"), "utf8");
  if (
    !/^User-agent:\s+\*\s*$/mu.test(robots) ||
    !/^Allow:\s+\/\s*$/mu.test(robots) ||
    !robots.includes(`Sitemap: ${SEO_SITE_URL}sitemap.xml`)
  ) {
    throw new Error(
      "robots.txt must allow crawling and advertise the canonical sitemap.",
    );
  }

  const sitemap = await readFile(path.join(outputDirectory, "sitemap.xml"), "utf8");
  const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gu)].map(
    (match) => match[1],
  );
  const expectedSitemapUrls = INDEXABLE_SEO_PAGES.map(
    ({ route }) => new URL(route, SEO_SITE_URL).href,
  );
  if (JSON.stringify(sitemapUrls) !== JSON.stringify(expectedSitemapUrls)) {
    throw new Error("sitemap.xml must contain only the canonical indexable routes.");
  }

  const titles = new Set();
  const descriptions = new Set();
  for (const page of INDEXABLE_SEO_PAGES) {
    const html = await readFile(path.join(outputDirectory, page.file), "utf8");
    const metadata = assertPageMetadata(html, page.route, { indexable: true });
    titles.add(metadata.title);
    descriptions.add(metadata.description);
  }
  for (const page of NOINDEX_SEO_PAGES) {
    const html = await readFile(path.join(outputDirectory, page.file), "utf8");
    assertPageMetadata(html, page.route, { indexable: false });
  }
  if (titles.size !== INDEXABLE_SEO_PAGES.length) {
    throw new Error("Indexable routes must have unique page titles.");
  }
  if (descriptions.size !== INDEXABLE_SEO_PAGES.length) {
    throw new Error("Indexable routes must have unique meta descriptions.");
  }

  const homeHtml = await readFile(path.join(outputDirectory, "index.html"), "utf8");
  const structuredData = homeHtml.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/u,
  )?.[1];
  if (!structuredData) {
    throw new Error("Home HTML is missing WebSite structured data.");
  }
  const website = JSON.parse(structuredData);
  if (
    website["@type"] !== "WebSite" ||
    website.name !== "Fretarium" ||
    website.url !== SEO_SITE_URL
  ) {
    throw new Error("Home HTML contains invalid WebSite structured data.");
  }
}

export async function verifyStaticExport(outputDirectory) {
  const basePath = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);
  const files = await walk(outputDirectory);
  const noJekyll = files.find((file) => path.basename(file) === ".nojekyll");

  if (!noJekyll) {
    throw new Error("Static export is missing out/.nojekyll.");
  }

  const htmlFiles = files.filter((file) => file.endsWith(".html"));
  if (htmlFiles.length === 0) {
    throw new Error("Static export contains no HTML routes.");
  }

  const requiredFiles = [
    "manifest.webmanifest",
    "robots.txt",
    "sitemap.xml",
    "sw.js",
    "icons/icon-192.png",
    "icons/icon-512.png",
    "offline/index.html",
  ];
  for (const requiredFile of requiredFiles) {
    if (
      !files.some(
        (file) =>
          path.relative(outputDirectory, file).split(path.sep).join("/") ===
          requiredFile,
      )
    ) {
      throw new Error(`Static export is missing ${requiredFile}.`);
    }
  }

  await verifySeoArtifacts(outputDirectory);

  const manifest = JSON.parse(
    await readFile(path.join(outputDirectory, "manifest.webmanifest"), "utf8"),
  );
  const expectedScope = `${basePath}/`;
  if (
    manifest.start_url !== expectedScope ||
    manifest.scope !== expectedScope ||
    manifest.icons?.some(
      (icon) => typeof icon.src !== "string" || !icon.src.startsWith(expectedScope),
    )
  ) {
    throw new Error(
      `Manifest does not use the expected ${expectedScope} scope and icon paths.`,
    );
  }

  const homeHtml = await readFile(path.join(outputDirectory, "index.html"), "utf8");
  const initialScripts = [...homeHtml.matchAll(/<script[^>]+src="([^"]+\.js)"/gu)].map(
    (match) => match[1],
  );
  let initialJsBytes = 0;
  for (const scriptUrl of initialScripts) {
    const pathname = new URL(scriptUrl, "https://local.invalid").pathname;
    const relativePath =
      basePath !== "" && pathname.startsWith(`${basePath}/`)
        ? pathname.slice(basePath.length)
        : pathname;
    const scriptFile = path.resolve(outputDirectory, `.${relativePath}`);
    initialJsBytes += gzipSync(await readFile(scriptFile)).byteLength;
  }
  if (initialJsBytes > INITIAL_JS_BUDGET) {
    throw new Error(
      `Initial compressed JavaScript is ${initialJsBytes} bytes, above the 250 KiB budget.`,
    );
  }

  if (basePath === "") {
    return { basePath, fileCount: files.length, initialJsBytes };
  }

  const forbiddenRoots = [
    'href="/_next',
    'src="/_next',
    'href="/icons',
    'src="/icons',
    'content="/icons',
  ];

  for (const file of files.filter((item) => TEXT_EXTENSION.test(item))) {
    const text = await readFile(file, "utf8");
    const invalidReference = forbiddenRoots.find((reference) =>
      text.includes(reference),
    );

    if (invalidReference) {
      throw new Error(
        `${path.relative(outputDirectory, file)} contains a root-relative ` +
          `${invalidReference} reference with base path ${basePath}.`,
      );
    }
  }

  if (!homeHtml.includes(`${basePath}/_next/`)) {
    throw new Error(
      `Home HTML does not reference the expected ${basePath}/_next/ path.`,
    );
  }

  return { basePath, fileCount: files.length, initialJsBytes };
}

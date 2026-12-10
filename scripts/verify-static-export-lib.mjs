import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";

const TEXT_EXTENSION = /\.(?:css|html|js|json|map|txt|webmanifest)$/;
const INITIAL_JS_BUDGET = 250 * 1024;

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

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const TEXT_EXTENSION = /\.(?:css|html|js|json|map|txt|webmanifest)$/;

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

  if (basePath === "") {
    return { basePath, fileCount: files.length };
  }

  const forbiddenRoots = [
    'href="/_next',
    'src="/_next',
    'href="/icons',
    'src="/icons',
    'content="/icons',
    '"/sw.js"',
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

  const homeHtml = await readFile(path.join(outputDirectory, "index.html"), "utf8");
  if (!homeHtml.includes(`${basePath}/_next/`)) {
    throw new Error(
      `Home HTML does not reference the expected ${basePath}/_next/ path.`,
    );
  }

  return { basePath, fileCount: files.length };
}

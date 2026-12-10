import { access, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { verifyStaticExport } from "./verify-static-export-lib.mjs";

const outputDirectory = path.resolve("out");

await access(outputDirectory);
await writeFile(path.join(outputDirectory, ".nojekyll"), "");
await verifyStaticExport(outputDirectory);

const files = await readdir(outputDirectory);
console.log(
  `Static export finalized with ${files.length} top-level entries and .nojekyll.`,
);

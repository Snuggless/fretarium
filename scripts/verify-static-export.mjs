import path from "node:path";

import { verifyStaticExport } from "./verify-static-export-lib.mjs";

const outputDirectory = path.resolve("out");
const result = await verifyStaticExport(outputDirectory);

console.log(
  `Verified ${result.fileCount} files for base path ${
    result.basePath || "(root)"
  }; initial JS is ${result.initialJsBytes} bytes compressed.`,
);

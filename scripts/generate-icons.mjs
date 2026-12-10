import { readFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const source = await readFile(path.resolve("public/icons/icon.svg"));

for (const size of [192, 512]) {
  await sharp(source)
    .resize(size, size)
    .png()
    .toFile(path.resolve(`public/icons/icon-${size}.png`));
}

console.log("Generated original Fretarium PWA icons.");

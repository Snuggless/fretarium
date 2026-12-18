import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ALLOWED_TEXT_EXTENSIONS = new Set([
  ".cjs",
  ".css",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".svg",
  ".ts",
  ".tsx",
  ".txt",
  ".xml",
  ".yaml",
  ".yml",
]);
const ALLOWED_BINARY_EXTENSIONS = new Set([".png"]);
const ALLOWED_EXTENSIONLESS_PATHS = new Set([
  ".editorconfig",
  ".gitattributes",
  ".github/CODEOWNERS",
  ".gitignore",
  ".npmrc",
  ".nvmrc",
  ".prettierignore",
  "LICENSE",
]);
const MAX_GIT_OUTPUT_BYTES = 128 * 1024 * 1024;
const UTF8_DECODER = new TextDecoder("utf-8", { fatal: true });
const IMMUTABLE_ACTION_PATTERN =
  /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+@[0-9a-f]{40}$/u;
const TAB = 0x09;
const LF = 0x0a;
const BOM = Buffer.from([0xef, 0xbb, 0xbf]);

function runGit(repositoryPath, args, { input } = {}) {
  const result = spawnSync("git", ["-C", repositoryPath, ...args], {
    encoding: null,
    input,
    maxBuffer: MAX_GIT_OUTPUT_BYTES,
  });

  if (result.error) {
    throw new Error(`Unable to run git ${args.join(" ")}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    const stderr = result.stderr.toString("utf8").trim();
    throw new Error(`git ${args.join(" ")} failed${stderr ? `: ${stderr}` : "."}`);
  }

  return result.stdout;
}

function decodeUtf8(bytes) {
  return UTF8_DECODER.decode(bytes);
}

function compareDiagnostics(left, right) {
  if (left === right) {
    return 0;
  }
  return left < right ? -1 : 1;
}

function parseIndex(repositoryPath) {
  const output = runGit(repositoryPath, ["ls-files", "--stage", "-z"]);
  const records = [];
  let offset = 0;
  const diagnostics = [];

  while (offset < output.length) {
    const end = output.indexOf(0, offset);
    if (end === -1) {
      throw new Error("git ls-files returned a malformed NUL-delimited index.");
    }

    const record = output.subarray(offset, end);
    offset = end + 1;
    if (record.length === 0) {
      continue;
    }

    const tab = record.indexOf(TAB);
    if (tab === -1) {
      throw new Error("git ls-files returned a malformed staged entry.");
    }

    const header = record.subarray(0, tab).toString("ascii");
    const match = /^([0-7]+) ([0-9a-f]+) ([0-3])$/u.exec(header);
    if (!match) {
      throw new Error(`git ls-files returned an unknown staged entry: ${header}`);
    }

    const pathBytes = record.subarray(tab + 1);
    let filePath;
    try {
      filePath = decodeUtf8(pathBytes);
    } catch {
      diagnostics.push("Git index contains a path that is not valid UTF-8.");
      continue;
    }

    records.push({
      mode: match[1],
      objectName: match[2],
      path: filePath,
      stage: match[3],
    });
  }

  return { diagnostics, records };
}

function classifyPath(filePath) {
  const extension = path.posix.extname(filePath);
  if (extension === "") {
    return ALLOWED_EXTENSIONLESS_PATHS.has(filePath) ? "text" : undefined;
  }
  if (ALLOWED_TEXT_EXTENSIONS.has(extension)) {
    return "text";
  }
  if (ALLOWED_BINARY_EXTENSIONS.has(extension)) {
    return "binary";
  }
  return undefined;
}

function readBlobBatch(repositoryPath, objectNames) {
  if (objectNames.length === 0) {
    return new Map();
  }

  const input = Buffer.from(`${objectNames.join("\n")}\n`, "ascii");
  const output = runGit(repositoryPath, ["cat-file", "--batch"], { input });
  const blobs = new Map();
  let offset = 0;

  for (const objectName of objectNames) {
    const headerEnd = output.indexOf(LF, offset);
    if (headerEnd === -1) {
      throw new Error("git cat-file returned a truncated batch header.");
    }

    const header = output.subarray(offset, headerEnd).toString("ascii");
    const match = /^([0-9a-f]+) blob ([0-9]+)$/u.exec(header);
    if (!match || match[1] !== objectName) {
      throw new Error(`git cat-file returned an unexpected object: ${header}`);
    }

    const blobSize = Number.parseInt(match[2], 10);
    const blobStart = headerEnd + 1;
    const blobEnd = blobStart + blobSize;
    if (blobEnd >= output.length || output[blobEnd] !== LF) {
      throw new Error(`git cat-file returned a truncated blob for ${objectName}.`);
    }

    blobs.set(objectName, output.subarray(blobStart, blobEnd));
    offset = blobEnd + 1;
  }

  if (offset !== output.length) {
    throw new Error("git cat-file returned unexpected trailing batch data.");
  }

  return blobs;
}

function validateTextBlob(filePath, blob) {
  const diagnostics = [];
  if (blob.subarray(0, BOM.length).equals(BOM)) {
    diagnostics.push(`${filePath}: text blob contains a UTF-8 BOM.`);
  }

  let text;
  try {
    text = decodeUtf8(blob);
  } catch {
    diagnostics.push(`${filePath}: text blob is not valid UTF-8.`);
  }

  if (blob.includes(0x0d)) {
    diagnostics.push(`${filePath}: text blob contains CR line endings; use LF.`);
  }
  if (blob.length === 0 || blob[blob.length - 1] !== LF) {
    diagnostics.push(`${filePath}: text blob is missing a final newline.`);
  }

  return { diagnostics, text };
}

function parseUsesValue(rawValue) {
  const value = rawValue.trim();
  if (value.startsWith('"') || value.startsWith("'")) {
    const quote = value[0];
    const closingQuote = value.indexOf(quote, 1);
    if (closingQuote !== -1) {
      const remainder = value.slice(closingQuote + 1).trim();
      if (remainder === "" || remainder.startsWith("#")) {
        return value.slice(1, closingQuote);
      }
    }
    return value;
  }

  return value.replace(/\s+#.*$/u, "").trim();
}

function findClosingQuote(line, start) {
  const quote = line[start];
  for (let index = start + 1; index < line.length; index += 1) {
    if (line[index] === "\\") {
      index += 1;
      continue;
    }
    if (line[index] !== quote) {
      continue;
    }
    if (quote === "'" && line[index + 1] === "'") {
      index += 1;
      continue;
    }
    return index;
  }
  return line.length;
}

function readUsesValue(line, colonIndex) {
  let start = colonIndex + 1;
  while (/\s/u.test(line[start] ?? "")) {
    start += 1;
  }

  if (line[start] === "'" || line[start] === '"') {
    const end = findClosingQuote(line, start);
    return { end: end + 1, rawValue: line.slice(start, end + 1) };
  }

  let end = start;
  while (end < line.length) {
    if (line[end] === "," || line[end] === "}") {
      break;
    }
    if (line[end] === "#" && (end === start || /\s/u.test(line[end - 1]))) {
      break;
    }
    end += 1;
  }
  return { end, rawValue: line.slice(start, end) };
}

function hasUsesKeyPrefix(prefix) {
  return /^\s*(?:-\s*)?$/u.test(prefix) || /[,{]\s*$/u.test(prefix);
}

function findUsesValues(line) {
  const values = [];
  let index = 0;

  while (index < line.length) {
    const character = line[index];
    if (character === "'" || character === '"') {
      const end = findClosingQuote(line, index);
      let colonIndex = end + 1;
      while (/\s/u.test(line[colonIndex] ?? "")) {
        colonIndex += 1;
      }
      if (
        line.slice(index + 1, end) === "uses" &&
        hasUsesKeyPrefix(line.slice(0, index)) &&
        line[colonIndex] === ":"
      ) {
        const result = readUsesValue(line, colonIndex);
        values.push(parseUsesValue(result.rawValue));
        index = result.end;
        continue;
      }
      index = end + 1;
      continue;
    }

    if (character === "#" && (index === 0 || /\s/u.test(line[index - 1]))) {
      break;
    }
    if (line.startsWith("uses", index) && hasUsesKeyPrefix(line.slice(0, index))) {
      let colonIndex = index + 4;
      while (/\s/u.test(line[colonIndex] ?? "")) {
        colonIndex += 1;
      }
      if (line[colonIndex] === ":") {
        const result = readUsesValue(line, colonIndex);
        values.push(parseUsesValue(result.rawValue));
        index = result.end;
        continue;
      }
    }
    index += 1;
  }

  return values;
}

function validateActionReferences(filePath, text) {
  const diagnostics = [];
  const isWorkflow = /^\.github\/workflows\/[^/]+\.(?:yml|yaml)$/u.test(filePath);
  if (!isWorkflow) {
    return diagnostics;
  }

  let blockScalarIndent;
  for (const [index, line] of text.split("\n").entries()) {
    const indentation = line.match(/^\s*/u)[0].length;
    if (blockScalarIndent !== undefined) {
      if (line.trim() === "" || indentation > blockScalarIndent) {
        continue;
      }
      blockScalarIndent = undefined;
    }

    const usesValues = findUsesValues(line);
    if (usesValues.length > 0) {
      for (const value of usesValues) {
        if (value.startsWith("./") || IMMUTABLE_ACTION_PATTERN.test(value)) {
          continue;
        }

        diagnostics.push(
          `${filePath}:${index + 1}: workflow action "${value}" is not pinned to a full lowercase commit SHA.`,
        );
      }
      continue;
    }

    const malformedUsesKey = /^\s*(?:-\s*)?(?:"uses"|'uses'|uses)\s*:/u.test(line);
    if (malformedUsesKey) {
      const value = line.replace(/^[^:]+:\s*/u, "").trim();
      if (value.startsWith("./") || IMMUTABLE_ACTION_PATTERN.test(value)) {
        continue;
      }

      diagnostics.push(
        `${filePath}:${index + 1}: workflow action "${value}" is not pinned to a full lowercase commit SHA.`,
      );
      continue;
    }

    if (/^\s*(?:-\s*)?[^#]+:\s*[|>][0-9+-]*(?:\s+#.*)?$/u.test(line)) {
      blockScalarIndent = indentation;
    }
  }

  return diagnostics;
}

export function checkRepository(repositoryPath) {
  const { diagnostics, records } = parseIndex(repositoryPath);
  const readableEntries = [];

  for (const entry of records) {
    if (entry.stage !== "0") {
      diagnostics.push(
        `${entry.path}: unresolved index stage ${entry.stage} is not allowed.`,
      );
      continue;
    }
    if (entry.mode !== "100644") {
      diagnostics.push(
        `${entry.path}: Git mode ${entry.mode} is not allowed; use 100644.`,
      );
      continue;
    }

    const kind = classifyPath(entry.path);
    if (!kind) {
      const extension = path.posix.extname(entry.path);
      diagnostics.push(
        extension
          ? `${entry.path}: extension ${extension} is not allowlisted.`
          : `${entry.path}: extensionless path is not allowlisted.`,
      );
      continue;
    }
    if (kind === "text") {
      readableEntries.push(entry);
    }
  }

  const blobs = readBlobBatch(repositoryPath, [
    ...new Set(readableEntries.map(({ objectName }) => objectName)),
  ]);

  for (const entry of readableEntries) {
    const blob = blobs.get(entry.objectName);
    if (!blob) {
      throw new Error(`Missing indexed blob for ${entry.path}.`);
    }

    const result = validateTextBlob(entry.path, blob);
    diagnostics.push(...result.diagnostics);
    if (result.text !== undefined) {
      diagnostics.push(...validateActionReferences(entry.path, result.text));
    }
  }

  diagnostics.sort(compareDiagnostics);
  return { diagnostics, trackedFileCount: records.length };
}

function main() {
  if (process.argv.length > 3) {
    throw new Error("Usage: node scripts/check-repo-hygiene.mjs [repository-path]");
  }

  const repositoryPath = path.resolve(process.argv[2] ?? ".");
  const result = checkRepository(repositoryPath);
  if (result.diagnostics.length > 0) {
    for (const diagnostic of result.diagnostics) {
      console.error(`- ${diagnostic}`);
    }
    console.error(
      `Repository hygiene failed with ${result.diagnostics.length} issue(s).`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Repository hygiene passed for ${result.trackedFileCount} tracked files.`,
  );
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  try {
    main();
  } catch (error) {
    console.error(
      `Repository hygiene could not run: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    process.exitCode = 1;
  }
}

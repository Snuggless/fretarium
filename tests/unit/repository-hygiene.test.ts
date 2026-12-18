import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

import { afterEach, describe, expect, it } from "vitest";

const checkerPath = path.resolve("scripts/check-repo-hygiene.mjs");
const temporaryRepositories: string[] = [];

function runCommand(command: string, args: string[], cwd: string, input?: string) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    input,
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed: ${result.stderr || result.stdout}`,
    );
  }
  return result.stdout.trim();
}

function createRepository() {
  const repositoryPath = mkdtempSync(
    path.join(tmpdir(), "fretarium-repository-hygiene-"),
  );
  temporaryRepositories.push(repositoryPath);
  runCommand("git", ["init", "--quiet"], repositoryPath);
  runCommand("git", ["config", "core.autocrlf", "false"], repositoryPath);
  runCommand("git", ["config", "user.email", "tests@example.invalid"], repositoryPath);
  runCommand("git", ["config", "user.name", "Hygiene Tests"], repositoryPath);
  return repositoryPath;
}

function addTrackedFile(
  repositoryPath: string,
  relativePath: string,
  contents: string | Buffer,
) {
  const filePath = path.join(repositoryPath, relativePath);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents);
  runCommand("git", ["add", "--", relativePath], repositoryPath);
}

function runChecker(repositoryPath: string) {
  return spawnSync(process.execPath, [checkerPath, repositoryPath], {
    encoding: "utf8",
  });
}

function expectFailure(repositoryPath: string, expectedDiagnostic: string) {
  const result = runChecker(repositoryPath);
  expect(result.status).toBe(1);
  expect(`${result.stdout}${result.stderr}`).toContain(expectedDiagnostic);
}

afterEach(() => {
  for (const repositoryPath of temporaryRepositories.splice(0)) {
    rmSync(repositoryPath, { force: true, recursive: true });
  }
});

describe("repository hygiene checker", () => {
  it("accepts reviewed text, binary, local-action, and ignored generated files", () => {
    const repositoryPath = createRepository();
    addTrackedFile(
      repositoryPath,
      ".gitattributes",
      "* text=auto eol=lf\n*.png binary\n",
    );
    addTrackedFile(repositoryPath, ".gitignore", "out/\n");
    addTrackedFile(repositoryPath, "README.md", "# Example\n");
    addTrackedFile(repositoryPath, "public/icon.png", Buffer.from([0x89, 0x50, 0x0d]));
    addTrackedFile(
      repositoryPath,
      ".github/workflows/example.yml",
      [
        "jobs:",
        "  example:",
        "    steps:",
        "      - uses: ./.github/actions/local",
        `      - uses: actions/checkout@${"a".repeat(40)} # v6`,
        "      - run: |",
        "          uses: actions/checkout@v6",
        "",
      ].join("\n"),
    );

    const ignoredFile = path.join(repositoryPath, "out", "generated.zip");
    mkdirSync(path.dirname(ignoredFile), { recursive: true });
    writeFileSync(ignoredFile, "ignored\n");

    const result = runChecker(repositoryPath);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Repository hygiene passed");
  });

  it.each([
    ["invalid UTF-8", Buffer.from([0xc3, 0x28, 0x0a]), "is not valid UTF-8"],
    ["a UTF-8 BOM", Buffer.from([0xef, 0xbb, 0xbf, 0x78, 0x0a]), "UTF-8 BOM"],
    ["CRLF", "one\r\ntwo\r\n", "CR line endings"],
    ["a missing final newline", "missing newline", "missing a final newline"],
  ])("rejects %s", (_name, contents, diagnostic) => {
    const repositoryPath = createRepository();
    addTrackedFile(repositoryPath, "README.md", contents);
    expectFailure(repositoryPath, diagnostic);
  });

  it("rejects an unapproved extension", () => {
    const repositoryPath = createRepository();
    addTrackedFile(repositoryPath, "archive.zip", "content\n");
    expectFailure(repositoryPath, "extension .zip is not allowlisted");
  });

  it("rejects an unapproved extensionless path", () => {
    const repositoryPath = createRepository();
    addTrackedFile(repositoryPath, "UNKNOWN", "content\n");
    expectFailure(repositoryPath, "extensionless path is not allowlisted");
  });

  it("rejects a symlink mode", () => {
    const repositoryPath = createRepository();
    const objectName = runCommand(
      "git",
      ["hash-object", "-w", "--stdin"],
      repositoryPath,
      "target.md\n",
    );
    runCommand(
      "git",
      ["update-index", "--add", "--cacheinfo", `120000,${objectName},link.md`],
      repositoryPath,
    );
    expectFailure(repositoryPath, "Git mode 120000 is not allowed");
  });

  it("rejects an executable mode", () => {
    const repositoryPath = createRepository();
    addTrackedFile(repositoryPath, "tool.mjs", "console.log('tool');\n");
    runCommand("git", ["update-index", "--chmod=+x", "tool.mjs"], repositoryPath);
    expectFailure(repositoryPath, "Git mode 100755 is not allowed");
  });

  it("rejects a mutable workflow action ref", () => {
    const repositoryPath = createRepository();
    addTrackedFile(
      repositoryPath,
      ".github/workflows/ci.yml",
      "steps:\n  - uses: actions/checkout@v6\n",
    );
    expectFailure(repositoryPath, "actions/checkout@v6");
    expectFailure(repositoryPath, "full lowercase commit SHA");
  });

  it.each([
    [
      "flow-style",
      ".github/workflows/ci.yml",
      "steps: [{ uses: actions/checkout@v6 }]\n",
    ],
    [
      "quoted",
      ".github/workflows/ci.yaml",
      'steps: [{ "uses": actions/checkout@v6 }]\n',
    ],
  ])("rejects a %s workflow action ref", (_name, filePath, contents) => {
    const repositoryPath = createRepository();
    addTrackedFile(repositoryPath, filePath, contents);
    expectFailure(repositoryPath, "actions/checkout@v6");
  });
});

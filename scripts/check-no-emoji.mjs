import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const textExtensions = new Set([
  ".css",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".toml",
  ".ts",
  ".tsx",
  ".webmanifest",
  ".yaml",
  ".yml",
]);
const ignoredDirectories = new Set([
  ".git",
  ".next",
  "coverage",
  "node_modules",
  "out",
  "test-results",
]);
const emojiPattern =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u20E3]/gu;

export function findEmojis(text) {
  return [...text.matchAll(emojiPattern)].map((match) => ({
    character: match[0],
    index: match.index,
  }));
}

async function findFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (
        !ignoredDirectories.has(entry.name) &&
        !(
          directory.endsWith(path.sep + "docs" + path.sep + "spec") &&
          entry.name === "figures"
        )
      ) {
        files.push(...(await findFiles(path.join(directory, entry.name))));
      }
    } else if (textExtensions.has(path.extname(entry.name))) {
      files.push(path.join(directory, entry.name));
    }
  }

  return files;
}

async function main() {
  const root = process.cwd();
  const files = await findFiles(root);
  const violations = [];

  for (const file of files) {
    const text = await readFile(file, "utf8");
    const matches = findEmojis(text);

    for (const match of matches) {
      const line = text.slice(0, match.index).split(/\r?\n/u).length;
      violations.push(`${path.relative(root, file)}:${line}`);
    }
  }

  if (violations.length > 0) {
    console.error(`Emoji characters found:\n${violations.join("\n")}`);
    process.exitCode = 1;
    return;
  }

  console.log(`TEST-INV-09-EMOJI passed for ${files.length} text files.`);
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  await main();
}

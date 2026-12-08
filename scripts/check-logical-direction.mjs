import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sourceRoot = fileURLToPath(new URL("../src/", import.meta.url));
const failures = [];

async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await visit(path);
      continue;
    }

    const extension = extname(path);
    if (![".css", ".tsx", ".jsx"].includes(extension)) continue;
    const source = await readFile(path, "utf8");
    const patterns =
      extension === ".css"
        ? [
            /(?:^|[;{\s])(?:margin|padding|border)-(?:left|right)\s*:/gm,
            /(?:^|[;{\s])(?:left|right)\s*:/gm,
            /text-align\s*:\s*(?:left|right)\b/gm,
          ]
        : [
            /\b(?:ml|mr|pl|pr|text-left|text-right|border-l|border-r|translate-x|left|right)-[A-Za-z0-9_.[\]%-]+/g,
            /\brounded-(?:l|r)(?:-[A-Za-z0-9_-]+)?\b/g,
          ];

    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        const line = source.slice(0, match.index).split("\n").length;
        failures.push(`${path}:${line}: ${match[0].trim()}`);
      }
    }
  }
}

await visit(sourceRoot);
if (failures.length > 0) {
  console.error(
    `Physical-direction styles are not allowed:\n${failures.join("\n")}`,
  );
  process.exitCode = 1;
} else {
  console.log("Logical-direction style check passed.");
}

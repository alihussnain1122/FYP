import { readdir, readFile } from "node:fs/promises";
import { join, resolve, relative } from "node:path";

const root = resolve(".next/static/chunks");
const forbiddenNames = [
  "CUSTOM_MODEL_API_KEY",
  "GEMINI_API_KEY",
  "QWEN_API_KEY",
  "DASHSCOPE_API_KEY",
  "REDUCTO_API_KEY",
  "OPENAI_API_KEY",
];
const findings = [];

async function visit(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await visit(path);
    } else if (/\.(?:js|mjs)$/.test(entry.name)) {
      const contents = await readFile(path, "utf8");
      for (const name of forbiddenNames) {
        if (contents.includes(name)) {
          findings.push(`${relative(process.cwd(), path)} contains ${name}`);
        }
      }
    }
  }
}

await visit(root);
if (findings.length) {
  throw new Error(
    `Server credential names reached client assets:\n${findings.join("\n")}`,
  );
}
console.info("No server credential names found in client JavaScript.");

import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const outputDirectories = [".next/static/chunks", ".next/server/app"];
const forbiddenFixtureText = /TestDrug[A-Z]|TestPatient[A-Z]|TEST_ONLY_/;
const findings = [];

async function visit(path) {
  let entries;
  try {
    entries = await readdir(path, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  for (const entry of entries) {
    const target = join(path, entry.name);
    if (entry.isDirectory()) {
      await visit(target);
    } else if (/\.(?:js|mjs|json|html)$/.test(entry.name)) {
      const contents = await readFile(target, "utf8");
      if (forbiddenFixtureText.test(contents)) {
        findings.push(relative(process.cwd(), target));
      }
    }
  }
}

for (const directory of outputDirectories) await visit(directory);
if (findings.length > 0) {
  console.error(
    `Test-only synthetic fixture values were found in production output:\n${findings.join("\n")}`,
  );
  process.exitCode = 1;
} else {
  console.info(
    "No test-only synthetic fixture values found in production output.",
  );
}

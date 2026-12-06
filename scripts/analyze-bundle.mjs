import { spawn } from "node:child_process";
import { join } from "node:path";

const nextCli = join(
  process.cwd(),
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);
const child = spawn(process.execPath, [nextCli, "build", "--webpack"], {
  env: { ...process.env, ANALYZE: "true" },
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error("Could not start the Next.js bundle analysis build.", error);
  process.exitCode = 1;
});

child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});

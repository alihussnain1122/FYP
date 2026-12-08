import { readFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { resolve, sep } from "node:path";

const outputDirectory = resolve(".next");
const budgetBytes = 170 * 1024;
const buildManifestPath = resolve(".next/build-manifest.json");
if (!existsSync(buildManifestPath)) {
  throw new Error("Run npm run build before checking the first-route size.");
}
const buildManifest = JSON.parse(readFileSync(buildManifestPath, "utf8"));
const legacyPolyfills = new Set(buildManifest.polyfillFiles ?? []);
const assets = new Set([
  ...(buildManifest.rootMainFiles ?? []),
  ...(buildManifest.pagesChunkGroupBootstrapParams?.["/page"]?.otherChunks ??
    []),
]);
for (const legacyPolyfill of legacyPolyfills) {
  assets.delete(legacyPolyfill);
}

if (assets.size === 0) {
  throw new Error("No initial JavaScript assets found in the build manifest.");
}

const files = [...assets].map((asset) => {
  const filePath = resolve(
    outputDirectory,
    decodeURIComponent(asset).replace(/^\/?_next\/?/, ""),
  );
  if (!filePath.startsWith(`${outputDirectory}${sep}`)) {
    throw new Error(`Unexpected asset path: ${asset}`);
  }

  const contents = readFileSync(filePath);
  const gzipBytes = gzipSync(contents, { level: 9 }).byteLength;
  if (/pdfjs|PDFWorker|pdf\.worker/i.test(contents.toString("utf8"))) {
    throw new Error(
      `PDF.js code is present in an initial route asset: ${asset}`,
    );
  }

  return { asset, gzipBytes };
});

const totalBytes = files.reduce((total, file) => total + file.gzipBytes, 0);
console.table(
  files
    .sort((left, right) => right.gzipBytes - left.gzipBytes)
    .map(({ asset, gzipBytes }) => ({
      asset,
      gzipBytes,
      gzipKiB: (gzipBytes / 1024).toFixed(1),
    })),
);
console.log(
  `Initial-route JavaScript: ${totalBytes} bytes (${(totalBytes / 1024).toFixed(1)} KiB); budget: ${budgetBytes} bytes (170 KiB).`,
);

if (totalBytes > budgetBytes) {
  throw new Error(
    `Initial-route JavaScript exceeds the 170 KiB gzip budget by ${totalBytes - budgetBytes} bytes.`,
  );
}

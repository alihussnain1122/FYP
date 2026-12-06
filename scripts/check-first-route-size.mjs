import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { resolve, sep } from "node:path";

const routeHtmlPath = resolve(".next/server/app/index.html");
const outputDirectory = resolve(".next");
const budgetBytes = 130 * 1024;
const html = readFileSync(routeHtmlPath, "utf8");
const assets = new Set();

for (const match of html.matchAll(/<script\b[^>]*>/gi)) {
  const tag = match[0];
  if (/\bnomodule\b/i.test(tag)) continue;
  const source = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
  if (source?.startsWith("/_next/static/")) assets.add(source);
}

for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
  const tag = match[0];
  if (!/\b(?:as=["']script["']|rel=["']modulepreload["'])/i.test(tag)) {
    continue;
  }
  const source = tag.match(/\b(?:href|imagesrcset)=["']([^"']+)["']/i)?.[1];
  if (source?.startsWith("/_next/static/")) assets.add(source);
}

if (assets.size === 0) {
  throw new Error(`No initial JavaScript assets found in ${routeHtmlPath}.`);
}

const files = [...assets].map((asset) => {
  const filePath = resolve(
    outputDirectory,
    decodeURIComponent(asset).replace(/^\/_next\//, ""),
  );
  if (!filePath.startsWith(`${outputDirectory}${sep}`)) {
    throw new Error(`Unexpected asset path in ${routeHtmlPath}: ${asset}`);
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
  `Initial-route JavaScript: ${totalBytes} bytes (${(totalBytes / 1024).toFixed(1)} KiB); budget: ${budgetBytes} bytes (130 KiB).`,
);

if (totalBytes > budgetBytes) {
  throw new Error(
    `Initial-route JavaScript exceeds the 130 KiB gzip budget by ${totalBytes - budgetBytes} bytes.`,
  );
}

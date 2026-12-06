export const maximumCaptureBytes = 8 * 1024 * 1024;
const maximumDimension = 2048;
const blurVarianceMinimum = 18;
const meanLuminanceMinimum = 35;
const clippedHighlightMaximum = 0.65;

export interface ClarityMetrics {
  laplacianVariance: number;
  meanLuminance: number;
  clippedHighlightFraction: number;
  clear: boolean;
}

export interface ProcessedCapture {
  blob: Blob;
  previewUrl: string;
  metrics: ClarityMetrics;
  width: number;
  height: number;
}

export function calculateClarity(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): ClarityMetrics {
  if (width < 3 || height < 3 || rgba.length !== width * height * 4) {
    throw new Error("Image pixels are incomplete.");
  }

  const luminance = new Float32Array(width * height);
  let luminanceSum = 0;
  let clippedHighlights = 0;
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const offset = pixel * 4;
    const value =
      rgba[offset] * 0.2126 +
      rgba[offset + 1] * 0.7152 +
      rgba[offset + 2] * 0.0722;
    luminance[pixel] = value;
    luminanceSum += value;
    if (value >= 250) clippedHighlights += 1;
  }

  const laplacianValues = new Float32Array((width - 2) * (height - 2));
  let laplacianIndex = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const current = y * width + x;
      laplacianValues[laplacianIndex] =
        luminance[current - width] +
        luminance[current - 1] +
        luminance[current + 1] +
        luminance[current + width] -
        4 * luminance[current];
      laplacianIndex += 1;
    }
  }
  const mean =
    laplacianValues.reduce((total, value) => total + value, 0) /
    laplacianValues.length;
  const laplacianVariance =
    laplacianValues.reduce((total, value) => total + (value - mean) ** 2, 0) /
    laplacianValues.length;
  const meanLuminance = luminanceSum / (width * height);
  const clippedHighlightFraction = clippedHighlights / (width * height);

  return {
    laplacianVariance,
    meanLuminance,
    clippedHighlightFraction,
    clear:
      laplacianVariance >= blurVarianceMinimum &&
      meanLuminance >= meanLuminanceMinimum &&
      clippedHighlightFraction <= clippedHighlightMaximum,
  };
}

type DecodedImage = ImageBitmap | HTMLImageElement;

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") return createImageBitmap(file);
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Image could not be encoded."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      0.88,
    );
  });
}

async function renderPdfFirstPage(file: File): Promise<HTMLCanvasElement> {
  const pdfjs = await import("pdfjs-dist/legacy/webpack.mjs");
  const loadingTask = pdfjs.getDocument({
    data: await file.arrayBuffer(),
  });
  const document = await loadingTask.promise;
  try {
    const page = await document.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(
      1,
      maximumDimension / Math.max(baseViewport.width, baseViewport.height),
    );
    const viewport = page.getViewport({ scale });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("PDF page could not be rendered.");
    await page.render({ canvas, viewport }).promise;
    return canvas;
  } finally {
    await loadingTask.destroy();
  }
}

async function renderImage(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await decodeImage(file);
  try {
    const scale = Math.min(
      1,
      maximumDimension / Math.max(bitmap.width, bitmap.height),
    );
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Image could not be processed.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    if ("close" in bitmap) bitmap.close();
  }
}

export async function preprocessCapture(file: File): Promise<ProcessedCapture> {
  if (file.size === 0 || file.size > maximumCaptureBytes) {
    throw new Error("capture-size");
  }
  const isPdf = file.type === "application/pdf";
  if (
    !isPdf &&
    file.type !== "image/jpeg" &&
    file.type !== "image/png" &&
    file.type !== "image/webp"
  ) {
    throw new Error("capture-type");
  }

  const canvas = isPdf
    ? await renderPdfFirstPage(file)
    : await renderImage(file);
  const analysisCanvas = window.document.createElement("canvas");
  const analysisScale = Math.min(
    1,
    256 / Math.max(canvas.width, canvas.height),
  );
  analysisCanvas.width = Math.max(3, Math.round(canvas.width * analysisScale));
  analysisCanvas.height = Math.max(
    3,
    Math.round(canvas.height * analysisScale),
  );
  const analysisContext = analysisCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!analysisContext) throw new Error("Image could not be analyzed.");
  analysisContext.drawImage(
    canvas,
    0,
    0,
    analysisCanvas.width,
    analysisCanvas.height,
  );
  const imageData = analysisContext.getImageData(
    0,
    0,
    analysisCanvas.width,
    analysisCanvas.height,
  );
  const metrics = calculateClarity(
    imageData.data,
    imageData.width,
    imageData.height,
  );
  const blob = await canvasBlob(canvas);
  return {
    blob,
    previewUrl: URL.createObjectURL(blob),
    metrics,
    width: canvas.width,
    height: canvas.height,
  };
}

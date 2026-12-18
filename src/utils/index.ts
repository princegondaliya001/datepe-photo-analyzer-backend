import sharp, { type Metadata } from "sharp";
import { BadRequestError } from "@/classes/CustomError";
import { UPLOAD_CONSTRAINTS } from "@/constants";
import type { TechnicalMetrics } from "@/types";

export interface PreparedImage {
  geminiJpegBuffer: Buffer;
  technical: TechnicalMetrics;
}

function isHeicInput(mimeType: string, fileName: string, detectedFormat?: string): boolean {
  const normalizedMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();
  const heicSet = new Set<string>(UPLOAD_CONSTRAINTS.heicMimeTypes);
  if (heicSet.has(normalizedMime)) return true;
  if (lowerName.endsWith(".heic") || lowerName.endsWith(".heif")) return true;
  if (detectedFormat === "heif" || detectedFormat === "heic") return true;
  return false;
}

function computeLaplacianVariance(gray: Buffer, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      const lap =
        gray[idx - width] +
        gray[idx - 1] +
        gray[idx + 1] +
        gray[idx + width] -
        4 * gray[idx];
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }

  if (count === 0) return 0;
  const mean = sum / count;
  const variance = sumSq / count - mean * mean;
  return Math.round(variance * 100) / 100;
}

function computeHistogramAndContrast(gray: Buffer, width: number, height: number): {
  meanLuminance: number;
  dynamicRange: number;
  clippedHighlightsRatio: number;
  clippedShadowsRatio: number;
  centerToEdgeContrastRatio: number;
} {
  const total = gray.length;
  if (total === 0) {
    return {
      meanLuminance: 0,
      dynamicRange: 0,
      clippedHighlightsRatio: 0,
      clippedShadowsRatio: 0,
      centerToEdgeContrastRatio: 1,
    };
  }

  const hist = new Uint32Array(256);
  let sum = 0;
  let clippedHigh = 0;
  let clippedLow = 0;

  let centerSum = 0;
  let centerSumSq = 0;
  let centerCount = 0;
  let edgeSum = 0;
  let edgeSumSq = 0;
  let edgeCount = 0;

  const xMin = Math.floor(width * 0.25);
  const xMax = Math.ceil(width * 0.75);
  const yMin = Math.floor(height * 0.2);
  const yMax = Math.ceil(height * 0.75);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const val = gray[rowOffset + x];
      hist[val]++;
      sum += val;
      if (val >= 250) clippedHigh++;
      if (val <= 5) clippedLow++;

      if (x >= xMin && x <= xMax && y >= yMin && y <= yMax) {
        centerSum += val;
        centerSumSq += val * val;
        centerCount++;
      } else {
        edgeSum += val;
        edgeSumSq += val * val;
        edgeCount++;
      }
    }
  }

  const findPercentile = (p: number): number => {
    const target = total * p;
    let cumulative = 0;
    for (let i = 0; i < 256; i++) {
      cumulative += hist[i];
      if (cumulative >= target) return i;
    }
    return 255;
  };

  const p2 = findPercentile(0.02);
  const p98 = findPercentile(0.98);

  const centerMean = centerCount > 0 ? centerSum / centerCount : 0;
  const edgeMean = edgeCount > 0 ? edgeSum / edgeCount : 0;
  const centerStd =
    centerCount > 0 ? Math.sqrt(Math.max(0, centerSumSq / centerCount - centerMean * centerMean)) : 1;
  const edgeStd =
    edgeCount > 0 ? Math.sqrt(Math.max(0, edgeSumSq / edgeCount - edgeMean * edgeMean)) : 1;

  const ratio = edgeStd > 1 ? centerStd / edgeStd : 1;

  return {
    meanLuminance: Math.round((sum / total) * 10) / 10,
    dynamicRange: Math.max(0, p98 - p2),
    clippedHighlightsRatio: Math.round((clippedHigh / total) * 10000) / 10000,
    clippedShadowsRatio: Math.round((clippedLow / total) * 10000) / 10000,
    centerToEdgeContrastRatio: Math.round(ratio * 100) / 100,
  };
}

/**
 * Validates uploaded image buffer, rejects HEIC, computes sharp metrics,
 * and returns a resized EXIF-stripped JPEG ready for Gemini Vision.
 */
export async function prepareImageAndMetrics(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<PreparedImage> {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestError("Uploaded image file is empty.");
  }

  if (buffer.length > UPLOAD_CONSTRAINTS.maxFileSizeBytes) {
    throw new BadRequestError("Image exceeds the 8 MB maximum file size.");
  }

  if (isHeicInput(mimeType, fileName)) {
    throw new BadRequestError(
      "HEIC/HEIF photos are not supported. Please convert to JPEG, PNG, or WebP before uploading."
    );
  }

  const allowedSet = new Set<string>(UPLOAD_CONSTRAINTS.allowedMimeTypes);
  if (!allowedSet.has(mimeType.toLowerCase())) {
    throw new BadRequestError("Unsupported file type. Please upload a JPEG, PNG, or WebP image.");
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new BadRequestError("Invalid or corrupted image file.");
  }

  if (isHeicInput(mimeType, fileName, metadata.format)) {
    throw new BadRequestError(
      "HEIC/HEIF photos are not supported. Please convert to JPEG, PNG, or WebP before uploading."
    );
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
    throw new BadRequestError("Image contents do not match a supported format (JPEG, PNG, or WebP).");
  }

  // Auto-orient pixels according to EXIF orientation, then work strictly without metadata
  const orientedInfo = await sharp(buffer).rotate().toBuffer({ resolveWithObject: true });
  const width = orientedInfo.info.width;
  const height = orientedInfo.info.height;

  // Analyze blur and luminance on a normalized max-512px greyscale buffer for consistent, fast metrics
  const analysisRaw = await sharp(orientedInfo.data)
    .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const blurLaplacianVariance = computeLaplacianVariance(
    analysisRaw.data,
    analysisRaw.info.width,
    analysisRaw.info.height
  );

  const histStats = computeHistogramAndContrast(
    analysisRaw.data,
    analysisRaw.info.width,
    analysisRaw.info.height
  );

  // Resize <= 1024x1024 and strip EXIF (omitting .withMetadata() strips all EXIF/GPS tags)
  const geminiJpegBuffer = await sharp(orientedInfo.data)
    .resize({
      width: UPLOAD_CONSTRAINTS.geminiMaxWidth,
      height: UPLOAD_CONSTRAINTS.geminiMaxHeight,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();

  const technical: TechnicalMetrics = {
    width,
    height,
    aspectRatio: Math.round((width / Math.max(1, height)) * 100) / 100,
    megapixels: Math.round(((width * height) / 1_000_000) * 100) / 100,
    blurLaplacianVariance,
    ...histStats,
  };

  return { geminiJpegBuffer, technical };
}

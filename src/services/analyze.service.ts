import { sanitizeFileName } from "@/common";
import { GeminiService } from "@/services/gemini.service";
import { calculatePhotoScore, rankComparedPhotos } from "@/services/scoring.service";
import type { CompareResult, ComparedPhotoInput, ScoringResult } from "@/types";
import { prepareImageAndMetrics } from "@/utils";

export interface UploadedImageBuffer {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}

export class AnalyzeService {
  static async analyzeSingle(file: UploadedImageBuffer): Promise<ScoringResult> {
    const cleanName = sanitizeFileName(file.fileName);
    const { geminiJpegBuffer, technical } = await prepareImageAndMetrics(
      file.buffer,
      file.mimeType,
      cleanName
    );

    const { vision, warning } = await GeminiService.analyzeImage(geminiJpegBuffer);
    return calculatePhotoScore({
      technical,
      vision,
      visionWarning: warning,
    });
  }

  static async analyzeCompare(files: UploadedImageBuffer[]): Promise<CompareResult> {
    const analyzed: ComparedPhotoInput[] = await Promise.all(
      files.map(async (file, index) => {
        const cleanName = sanitizeFileName(file.fileName);
        const result = await this.analyzeSingle(file);
        return {
          label: `Photo ${index + 1}`,
          fileName: cleanName,
          result,
        };
      })
    );

    return rankComparedPhotos(analyzed);
  }
}

import type { FastifyReply, FastifyRequest } from "fastify";
import { BadRequestError } from "@/classes/CustomError";
import { UPLOAD_CONSTRAINTS } from "@/constants";
import { AnalyzeService, type UploadedImageBuffer } from "@/services/analyze.service";

export class AnalyzeController {
  static async analyzeSingle(request: FastifyRequest, reply: FastifyReply) {
    const part = await request.file();
    if (!part) {
      throw new BadRequestError("Please upload one image file using the 'photo' field.");
    }

    const buffer = await part.toBuffer();
    const result = await AnalyzeService.analyzeSingle({
      buffer,
      mimeType: part.mimetype,
      fileName: part.filename,
    });

    return reply.status(200).send(result);
  }

  static async analyzeCompare(request: FastifyRequest, reply: FastifyReply) {
    const parts = request.files();
    const uploads: UploadedImageBuffer[] = [];

    for await (const part of parts) {
      const buffer = await part.toBuffer();
      uploads.push({
        buffer,
        mimeType: part.mimetype,
        fileName: part.filename,
      });
    }

    if (uploads.length !== UPLOAD_CONSTRAINTS.comparePhotoCount) {
      throw new BadRequestError(
        `Please upload exactly ${UPLOAD_CONSTRAINTS.comparePhotoCount} photos to compare.`
      );
    }

    const comparison = await AnalyzeService.analyzeCompare(uploads);
    return reply.status(200).send(comparison);
  }
}

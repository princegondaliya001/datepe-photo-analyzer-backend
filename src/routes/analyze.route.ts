import type { FastifyInstance } from "fastify";
import { Type } from "@sinclair/typebox";
import { AnalyzeController } from "@/controllers/analyze.controller";

const TechnicalMetricsResponseSchema = Type.Object({
  width: Type.Number(),
  height: Type.Number(),
  aspectRatio: Type.Number(),
  megapixels: Type.Number(),
  blurLaplacianVariance: Type.Number(),
  meanLuminance: Type.Number(),
  dynamicRange: Type.Number(),
  clippedHighlightsRatio: Type.Number(),
  clippedShadowsRatio: Type.Number(),
  centerToEdgeContrastRatio: Type.Number(),
});

const FactorBreakdownSchema = Type.Object({
  key: Type.String(),
  label: Type.String(),
  scoreOutOf10: Type.Number(),
  scoreOutOf100: Type.Number(),
  weightedGroup: Type.String(),
  weightPercent: Type.Number(),
  summary: Type.String(),
});

const ScoringResultResponseSchema = Type.Object({
  analysisMode: Type.Union([Type.Literal("hybrid"), Type.Literal("code-only")]),
  warning: Type.Union([Type.String(), Type.Null()]),
  score: Type.Number(),
  rawScoreOutOf100: Type.Number(),
  verdict: Type.String(),
  appliedCaps: Type.Array(Type.String()),
  factors: Type.Array(FactorBreakdownSchema),
  strengths: Type.Array(Type.String()),
  weaknesses: Type.Array(Type.String()),
  improvements: Type.Array(Type.String()),
  fairnessNote: Type.String(),
  technicalSummary: TechnicalMetricsResponseSchema,
});

const CompareResultResponseSchema = Type.Object({
  rankedPhotos: Type.Array(
    Type.Object({
      rank: Type.Number(),
      label: Type.String(),
      fileName: Type.String(),
      result: ScoringResultResponseSchema,
      rankReason: Type.String(),
    })
  ),
  summary: Type.String(),
  fairnessNote: Type.String(),
});

export async function analyzeRoutes(fastify: FastifyInstance) {
  fastify.get(
    "/health",
    {
      schema: {
        response: {
          200: Type.Object({ status: Type.Literal("ok") }),
        },
      },
    },
    async () => ({ status: "ok" as const })
  );

  fastify.post(
    "/analyze",
    {
      schema: {
        response: {
          200: ScoringResultResponseSchema,
        },
      },
    },
    AnalyzeController.analyzeSingle
  );

  fastify.post(
    "/analyze/compare",
    {
      schema: {
        response: {
          200: CompareResultResponseSchema,
        },
      },
    },
    AnalyzeController.analyzeCompare
  );
}

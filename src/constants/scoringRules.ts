import type { DisplayedFactorKey, Verdict, WeightedFactorKey } from "@/types";

/**
 * 7 weighted factors (sum = 100).
 * Safety is NOT weighted; it acts as a hard gate before the verdict is returned.
 */
export const SCORING_WEIGHTS: Record<WeightedFactorKey, number> = {
  faceVisibility: 25,
  lightingBlurResolution: 20,
  expressionAndEyeContact: 15,
  compositionAndFraming: 15,
  background: 10,
  obstructionsOrGroup: 10,
  authenticity: 5,
};

/**
 * Exact mapping from the 9 displayed UI factors to the 7 weighted factors (plus Safety gate).
 * Displayed "lighting" and "blurResolution" combine 50/50 into "lightingBlurResolution" (weight 20).
 */
export const DISPLAY_TO_WEIGHTED_MAP: Record<
  DisplayedFactorKey,
  { weightedGroup: WeightedFactorKey | "safetyGate"; effectiveWeight: number }
> = {
  faceVisibility: { weightedGroup: "faceVisibility", effectiveWeight: 25 },
  lighting: { weightedGroup: "lightingBlurResolution", effectiveWeight: 10 },
  blurResolution: { weightedGroup: "lightingBlurResolution", effectiveWeight: 10 },
  expressionAndEyeContact: { weightedGroup: "expressionAndEyeContact", effectiveWeight: 15 },
  compositionAndFraming: { weightedGroup: "compositionAndFraming", effectiveWeight: 15 },
  background: { weightedGroup: "background", effectiveWeight: 10 },
  obstructionsOrGroup: { weightedGroup: "obstructionsOrGroup", effectiveWeight: 10 },
  authenticity: { weightedGroup: "authenticity", effectiveWeight: 5 },
  safety: { weightedGroup: "safetyGate", effectiveWeight: 0 },
};

/**
 * Hard caps applied AFTER weighted scoring.
 * Note: sunglassesOrFaceMask applies ONLY to sunglasses or a mask hiding the face,
 * never to normal glasses, hijab, turban, or caps.
 */
export const HARD_CAPS = {
  noClearFaceMaxScore: 4,
  groupPhotoMaxScore: 4,
  sunglassesOrMaskMaxScore: 4,
  safetyFlagMaxScore: 1,
} as const;

/**
 * Final /10 verdict thresholds (after rounding raw 0-100 score to 1-10).
 * 8-10 -> "Good to use", 5-7 -> "Use with changes", 1-4 -> "Do not use".
 */
export const VERDICT_THRESHOLDS = {
  goodToUseMin: 8,
  useWithChangesMin: 5,
  labels: {
    good: "Good to use" as Verdict,
    changes: "Use with changes" as Verdict,
    avoid: "Do not use" as Verdict,
  },
} as const;

/**
 * Code-based pixel & histogram thresholds (used with sharp).
 * Lighting uses dynamic range, clipping, and subject-to-edge contrast (never a fixed skin brightness target).
 */
export const TECHNICAL_THRESHOLDS = {
  minReadableWidth: 480,
  idealWidth: 900,
  minBlurVariance: 55,
  idealBlurVariance: 180,
  minDynamicRange: 95,
  idealDynamicRange: 185,
  maxClippedRatio: 0.18,
  idealFaceRatioMin: 0.16,
  idealFaceRatioMax: 0.55,
} as const;

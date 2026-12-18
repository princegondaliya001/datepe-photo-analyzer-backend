import type {
  CompareResult,
  ComparedPhotoInput,
  DisplayedFactorKey,
  FactorBreakdownItem,
  RankedPhotoItem,
  ScoringInput,
  ScoringResult,
  TechnicalMetrics,
  Verdict,
  VisionSignals,
} from "@/types";
import {
  CAP_EXPLANATIONS,
  DISPLAY_TO_WEIGHTED_MAP,
  FAIRNESS_NOTE,
  FACTOR_LABELS,
  HARD_CAPS,
  IMPROVEMENT_TEMPLATES,
  SCORING_WEIGHTS,
  STRENGTH_TEMPLATES,
  TECHNICAL_THRESHOLDS,
  VERDICT_THRESHOLDS,
  WEAKNESS_TEMPLATES,
} from "@/constants";

function clamp(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function toOutOf10(scoreOutOf100: number): number {
  return Math.max(1, Math.min(10, Math.round(clamp(scoreOutOf100, 0, 100) / 10)));
}

function isCompleteVisionSignals(vision: Partial<VisionSignals> | null | undefined): vision is VisionSignals {
  if (!vision || typeof vision !== "object") return false;
  return (
    typeof vision.faceVisible === "boolean" &&
    typeof vision.faceVisibilityScore === "number" &&
    typeof vision.faceSizeRatio === "number" &&
    typeof vision.sunglassesOrFaceMask === "boolean" &&
    typeof vision.groupPhoto === "boolean" &&
    typeof vision.expressionAndEyeContactScore === "number" &&
    typeof vision.compositionAndFramingScore === "number" &&
    typeof vision.backgroundScore === "number" &&
    typeof vision.obstructionsOrGroupScore === "number" &&
    typeof vision.authenticityScore === "number" &&
    typeof vision.heavyFilterOrEdit === "boolean" &&
    typeof vision.lightingQualityScore === "number" &&
    typeof vision.safetyFlag === "boolean"
  );
}

/**
 * Computes code-based sub-scores (0-100) from sharp pixel metrics.
 * Fair for all skin tones: measures dynamic range, clipped pixels, and subject-vs-edge contrast
 * instead of rewarding higher average pixel brightness.
 */
export function scoreTechnicalMetrics(technical: TechnicalMetrics): {
  blurResolutionScore: number;
  exposureFairnessScore: number;
} {
  const minSide = Math.min(technical.width, technical.height);
  const resScore = clamp(
    ((minSide - TECHNICAL_THRESHOLDS.minReadableWidth * 0.5) /
      (TECHNICAL_THRESHOLDS.idealWidth - TECHNICAL_THRESHOLDS.minReadableWidth * 0.5)) *
      100
  );

  const blurScore = clamp(
    ((technical.blurLaplacianVariance - TECHNICAL_THRESHOLDS.minBlurVariance * 0.4) /
      (TECHNICAL_THRESHOLDS.idealBlurVariance - TECHNICAL_THRESHOLDS.minBlurVariance * 0.4)) *
      100
  );

  const blurResolutionScore = Math.round(blurScore * 0.65 + resScore * 0.35);

  const rangeScore = clamp(
    ((technical.dynamicRange - TECHNICAL_THRESHOLDS.minDynamicRange * 0.5) /
      (TECHNICAL_THRESHOLDS.idealDynamicRange - TECHNICAL_THRESHOLDS.minDynamicRange * 0.5)) *
      100
  );

  const totalClipped = technical.clippedHighlightsRatio + technical.clippedShadowsRatio;
  const clippingPenalty = clamp((totalClipped / TECHNICAL_THRESHOLDS.maxClippedRatio) * 45, 0, 55);

  const contrastBonus =
    technical.centerToEdgeContrastRatio >= 0.85 && technical.centerToEdgeContrastRatio <= 2.2
      ? 10
      : 0;

  const exposureFairnessScore = Math.round(clamp(rangeScore - clippingPenalty + contrastBonus));

  return { blurResolutionScore, exposureFairnessScore };
}

function getVerdict(scoreOutOf10: number, safetyFlag: boolean): Verdict {
  if (safetyFlag) {
    return VERDICT_THRESHOLDS.labels.avoid;
  }
  if (scoreOutOf10 >= VERDICT_THRESHOLDS.goodToUseMin) {
    return VERDICT_THRESHOLDS.labels.good;
  }
  if (scoreOutOf10 >= VERDICT_THRESHOLDS.useWithChangesMin) {
    return VERDICT_THRESHOLDS.labels.changes;
  }
  return VERDICT_THRESHOLDS.labels.avoid;
}

function buildCodeOnlyResult(
  technical: TechnicalMetrics,
  blurResolutionScore: number,
  exposureFairnessScore: number,
  visionWarning?: string
): ScoringResult {
  // Only lighting & blur/resolution (20% total weight) can be verified by code alone.
  // Unverified vision factors stay at 0 so the scorer NEVER invents a passing score.
  const lightingBlurCombined100 = Math.round((exposureFairnessScore + blurResolutionScore) / 2);
  const rawCodeOnlyOutOf100 = Math.round(
    (lightingBlurCombined100 * SCORING_WEIGHTS.lightingBlurResolution) / 100
  );
  const finalScore10 = Math.max(1, Math.min(HARD_CAPS.noClearFaceMaxScore, toOutOf10(rawCodeOnlyOutOf100)));

  const warningText =
    visionWarning ??
    "Vision model signals are missing or invalid. Returning a partial code-only result without inventing face, expression, or safety scores.";

  const orderedKeys: DisplayedFactorKey[] = [
    "faceVisibility",
    "lighting",
    "blurResolution",
    "expressionAndEyeContact",
    "compositionAndFraming",
    "background",
    "obstructionsOrGroup",
    "authenticity",
    "safety",
  ];

  const factors: FactorBreakdownItem[] = orderedKeys.map((key) => {
    const mapping = DISPLAY_TO_WEIGHTED_MAP[key];
    if (key === "lighting") {
      return {
        key,
        label: FACTOR_LABELS[key],
        scoreOutOf10: toOutOf10(exposureFairnessScore),
        scoreOutOf100: exposureFairnessScore,
        weightedGroup: mapping.weightedGroup,
        weightPercent: mapping.effectiveWeight,
        summary:
          exposureFairnessScore >= 75
            ? STRENGTH_TEMPLATES.lighting
            : WEAKNESS_TEMPLATES.lighting,
      };
    }
    if (key === "blurResolution") {
      return {
        key,
        label: FACTOR_LABELS[key],
        scoreOutOf10: toOutOf10(blurResolutionScore),
        scoreOutOf100: blurResolutionScore,
        weightedGroup: mapping.weightedGroup,
        weightPercent: mapping.effectiveWeight,
        summary:
          blurResolutionScore >= 75
            ? STRENGTH_TEMPLATES.blurResolution
            : WEAKNESS_TEMPLATES.blurResolution,
      };
    }
    return {
      key,
      label: FACTOR_LABELS[key],
      scoreOutOf10: 1,
      scoreOutOf100: 0,
      weightedGroup: mapping.weightedGroup,
      weightPercent: mapping.effectiveWeight,
      summary: "Not verified in code-only mode (vision analysis unavailable; score not invented).",
    };
  });

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const improvements: string[] = [
    "Retry when the vision analyzer is available to verify face clarity, expression, framing, and safety.",
  ];

  if (exposureFairnessScore >= 75) {
    strengths.push(`Lighting (code check): ${STRENGTH_TEMPLATES.lighting}`);
  } else {
    weaknesses.push(`Lighting (code check): ${WEAKNESS_TEMPLATES.lighting}`);
    improvements.push(`Lighting: ${IMPROVEMENT_TEMPLATES.lighting}`);
  }

  if (blurResolutionScore >= 75) {
    strengths.push(`Blur & resolution (code check): ${STRENGTH_TEMPLATES.blurResolution}`);
  } else {
    weaknesses.push(`Blur & resolution (code check): ${WEAKNESS_TEMPLATES.blurResolution}`);
    improvements.push(`Blur & resolution: ${IMPROVEMENT_TEMPLATES.blurResolution}`);
  }

  if (strengths.length === 0) {
    strengths.push("Image format and technical metadata were checked successfully.");
  }
  weaknesses.push("Face, expression, background, and safety checks could not run in code-only mode.");

  return {
    analysisMode: "code-only",
    warning: warningText,
    score: finalScore10,
    rawScoreOutOf100: rawCodeOnlyOutOf100,
    verdict: VERDICT_THRESHOLDS.labels.avoid,
    appliedCaps: [
      "Partial code-only mode: capped because face visibility and safety checks require vision verification.",
    ],
    factors,
    strengths,
    weaknesses,
    improvements,
    fairnessNote: FAIRNESS_NOTE,
    technicalSummary: technical,
  };
}

/**
 * Pure scoring function: combines sharp technical metrics + validated vision signals
 * using SCORING_WEIGHTS, HARD_CAPS, and VERDICT_THRESHOLDS. Makes zero network/API calls.
 * Always returns a whole number score from 1 to 10.
 */
export function calculatePhotoScore(input: ScoringInput): ScoringResult {
  const { technical, vision, visionWarning } = input;
  const { blurResolutionScore, exposureFairnessScore } = scoreTechnicalMetrics(technical);

  if (!isCompleteVisionSignals(vision)) {
    return buildCodeOnlyResult(technical, blurResolutionScore, exposureFairnessScore, visionWarning);
  }

  const lightingScore100 = Math.round(
    clamp(exposureFairnessScore * 0.6 + clamp(vision.lightingQualityScore) * 0.4)
  );

  let framingScore100 = clamp(vision.compositionAndFramingScore);
  if (vision.faceVisible && vision.faceSizeRatio < TECHNICAL_THRESHOLDS.idealFaceRatioMin) {
    framingScore100 = Math.min(framingScore100, 55);
  } else if (vision.faceVisible && vision.faceSizeRatio > TECHNICAL_THRESHOLDS.idealFaceRatioMax) {
    framingScore100 = Math.min(framingScore100, 70);
  }

  const authenticityScore100 = vision.heavyFilterOrEdit
    ? Math.min(clamp(vision.authenticityScore), 40)
    : clamp(vision.authenticityScore);

  const obstructionsScore100 =
    vision.groupPhoto || vision.sunglassesOrFaceMask
      ? Math.min(clamp(vision.obstructionsOrGroupScore), 30)
      : clamp(vision.obstructionsOrGroupScore);

  const faceVisibilityScore100 = vision.faceVisible
    ? clamp(vision.faceVisibilityScore)
    : Math.min(clamp(vision.faceVisibilityScore), 25);

  const lightingBlurCombined100 = Math.round((lightingScore100 + blurResolutionScore) / 2);

  const rawWeightedOutOf100 =
    (faceVisibilityScore100 * SCORING_WEIGHTS.faceVisibility +
      lightingBlurCombined100 * SCORING_WEIGHTS.lightingBlurResolution +
      clamp(vision.expressionAndEyeContactScore) * SCORING_WEIGHTS.expressionAndEyeContact +
      framingScore100 * SCORING_WEIGHTS.compositionAndFraming +
      clamp(vision.backgroundScore) * SCORING_WEIGHTS.background +
      obstructionsScore100 * SCORING_WEIGHTS.obstructionsOrGroup +
      authenticityScore100 * SCORING_WEIGHTS.authenticity) /
    100;

  let finalScore10 = toOutOf10(rawWeightedOutOf100);
  const appliedCaps: string[] = [];

  if (!vision.faceVisible) {
    finalScore10 = Math.min(finalScore10, HARD_CAPS.noClearFaceMaxScore);
    appliedCaps.push(CAP_EXPLANATIONS.noClearFace);
  }
  if (vision.groupPhoto) {
    finalScore10 = Math.min(finalScore10, HARD_CAPS.groupPhotoMaxScore);
    appliedCaps.push(CAP_EXPLANATIONS.groupPhoto);
  }
  if (vision.sunglassesOrFaceMask) {
    finalScore10 = Math.min(finalScore10, HARD_CAPS.sunglassesOrMaskMaxScore);
    appliedCaps.push(CAP_EXPLANATIONS.sunglassesOrFaceMask);
  }
  if (vision.safetyFlag) {
    finalScore10 = Math.min(finalScore10, HARD_CAPS.safetyFlagMaxScore);
    appliedCaps.push(
      vision.safetyReason
        ? `${CAP_EXPLANATIONS.safetyFlag} (${vision.safetyReason})`
        : CAP_EXPLANATIONS.safetyFlag
    );
  }

  // Enforce integer bounds 1..10 unconditionally
  finalScore10 = Math.max(1, Math.min(10, Math.round(finalScore10)));
  const verdict = getVerdict(finalScore10, vision.safetyFlag);

  const displayedScores: Record<DisplayedFactorKey, number> = {
    faceVisibility: faceVisibilityScore100,
    lighting: lightingScore100,
    blurResolution: blurResolutionScore,
    expressionAndEyeContact: clamp(vision.expressionAndEyeContactScore),
    compositionAndFraming: framingScore100,
    background: clamp(vision.backgroundScore),
    obstructionsOrGroup: obstructionsScore100,
    authenticity: authenticityScore100,
    safety: vision.safetyFlag ? 0 : 100,
  };

  const orderedKeys: DisplayedFactorKey[] = [
    "faceVisibility",
    "lighting",
    "blurResolution",
    "expressionAndEyeContact",
    "compositionAndFraming",
    "background",
    "obstructionsOrGroup",
    "authenticity",
    "safety",
  ];

  const factors: FactorBreakdownItem[] = orderedKeys.map((key) => {
    const score100 = displayedScores[key];
    const score10 = key === "safety" ? (vision.safetyFlag ? 1 : 10) : toOutOf10(score100);
    const mapping = DISPLAY_TO_WEIGHTED_MAP[key];
    const isStrong = key === "safety" ? !vision.safetyFlag : score100 >= 75;

    return {
      key,
      label: FACTOR_LABELS[key],
      scoreOutOf10: score10,
      scoreOutOf100: score100,
      weightedGroup: mapping.weightedGroup,
      weightPercent: mapping.effectiveWeight,
      summary: isStrong ? STRENGTH_TEMPLATES[key] : WEAKNESS_TEMPLATES[key],
    };
  });

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const improvements: string[] = [];

  for (const factor of factors) {
    if (factor.key === "safety") {
      if (vision.safetyFlag) {
        weaknesses.push(WEAKNESS_TEMPLATES.safety);
        improvements.push(IMPROVEMENT_TEMPLATES.safety);
      }
      continue;
    }
    if (factor.scoreOutOf100 >= 75) {
      strengths.push(`${factor.label}: ${STRENGTH_TEMPLATES[factor.key]}`);
    } else {
      weaknesses.push(`${factor.label} (${factor.scoreOutOf10}/10): ${WEAKNESS_TEMPLATES[factor.key]}`);
      improvements.push(`${factor.label}: ${IMPROVEMENT_TEMPLATES[factor.key]}`);
    }
  }

  if (strengths.length === 0) {
    strengths.push("Image uploaded cleanly in a supported format.");
  }
  if (improvements.length === 0 && finalScore10 < 10) {
    improvements.push("Strong overall shot—natural outdoor golden-hour light could elevate it to 10/10.");
  }

  return {
    analysisMode: "hybrid",
    warning: null,
    score: finalScore10,
    rawScoreOutOf100: Math.round(rawWeightedOutOf100),
    verdict,
    appliedCaps,
    factors,
    strengths,
    weaknesses,
    improvements,
    fairnessNote: FAIRNESS_NOTE,
    technicalSummary: technical,
  };
}

/**
 * Pure ranking function for 3 photos of the same person (most likeable first).
 */
export function rankComparedPhotos(photos: ComparedPhotoInput[]): CompareResult {
  const sorted = [...photos].sort((a, b) => {
    if (b.result.score !== a.result.score) {
      return b.result.score - a.result.score;
    }
    if (b.result.rawScoreOutOf100 !== a.result.rawScoreOutOf100) {
      return b.result.rawScoreOutOf100 - a.result.rawScoreOutOf100;
    }
    const faceA = a.result.factors.find((f) => f.key === "faceVisibility")?.scoreOutOf100 ?? 0;
    const faceB = b.result.factors.find((f) => f.key === "faceVisibility")?.scoreOutOf100 ?? 0;
    return faceB - faceA;
  });

  const rankedPhotos: RankedPhotoItem[] = sorted.map((item, idx) => {
    const topStrength = item.result.strengths[0] ?? "Balanced presentation";
    const mainIssue = item.result.weaknesses[0] ?? "No major weaknesses detected";
    const rankReason =
      idx === 0
        ? `Ranked #1 (${item.result.score}/10, ${item.result.verdict}): ${topStrength}`
        : `Ranked #${idx + 1} (${item.result.score}/10, ${item.result.verdict}): ${mainIssue}`;

    return {
      rank: idx + 1,
      label: item.label,
      fileName: item.fileName,
      result: item.result,
      rankReason,
    };
  });

  const winner = rankedPhotos[0];
  const summary = winner
    ? `${winner.label} (${winner.fileName}) is the strongest dating profile photo at ${winner.result.score}/10 (${winner.result.verdict}), outperforming the other uploads on overall face clarity, lighting, and presentation.`
    : "No photos provided for comparison.";

  return {
    rankedPhotos,
    summary,
    fairnessNote: FAIRNESS_NOTE,
  };
}

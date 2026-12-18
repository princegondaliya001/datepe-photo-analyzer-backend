import { calculatePhotoScore, rankComparedPhotos, scoreTechnicalMetrics } from "@/services/scoring.service";
import { DISPLAY_TO_WEIGHTED_MAP, SCORING_WEIGHTS, VERDICT_THRESHOLDS } from "@/constants";
import type { ScoringInput, TechnicalMetrics, VisionSignals } from "@/types";

function makeTechnical(overrides: Partial<TechnicalMetrics> = {}): TechnicalMetrics {
  return {
    width: 1080,
    height: 1350,
    aspectRatio: 0.8,
    megapixels: 1.46,
    blurLaplacianVariance: 220,
    meanLuminance: 135,
    dynamicRange: 195,
    clippedHighlightsRatio: 0.01,
    clippedShadowsRatio: 0.01,
    centerToEdgeContrastRatio: 1.15,
    ...overrides,
  };
}

function makeVision(overrides: Partial<VisionSignals> = {}): VisionSignals {
  return {
    faceVisible: true,
    faceVisibilityScore: 95,
    faceSizeRatio: 0.3,
    sunglassesOrFaceMask: false,
    groupPhoto: false,
    expressionAndEyeContactScore: 92,
    compositionAndFramingScore: 90,
    backgroundScore: 88,
    obstructionsOrGroupScore: 95,
    authenticityScore: 95,
    heavyFilterOrEdit: false,
    lightingQualityScore: 90,
    safetyFlag: false,
    safetyReason: null,
    ...overrides,
  };
}

describe("Scoring Rules & Pure Calculation", () => {
  test("7 weighted factors sum strictly to 100 and 9 displayed factors map cleanly", () => {
    const totalWeight = Object.values(SCORING_WEIGHTS).reduce((acc, val) => acc + val, 0);
    expect(totalWeight).toBe(100);

    expect(Object.keys(DISPLAY_TO_WEIGHTED_MAP)).toHaveLength(9);
    expect(DISPLAY_TO_WEIGHTED_MAP.safety.weightedGroup).toBe("safetyGate");
    expect(DISPLAY_TO_WEIGHTED_MAP.safety.effectiveWeight).toBe(0);
    expect(
      DISPLAY_TO_WEIGHTED_MAP.lighting.effectiveWeight +
        DISPLAY_TO_WEIGHTED_MAP.blurResolution.effectiveWeight
    ).toBe(SCORING_WEIGHTS.lightingBlurResolution);
  });

  test("final score is always a whole number bounded between minimum 1 and maximum 10", () => {
    const maxResult = calculatePhotoScore({
      technical: makeTechnical({ width: 2000, height: 2500, blurLaplacianVariance: 400, dynamicRange: 240 }),
      vision: makeVision({
        faceVisibilityScore: 100,
        expressionAndEyeContactScore: 100,
        compositionAndFramingScore: 100,
        backgroundScore: 100,
        obstructionsOrGroupScore: 100,
        authenticityScore: 100,
        lightingQualityScore: 100,
      }),
    });
    expect(maxResult.score).toBe(10);
    expect(Number.isInteger(maxResult.score)).toBe(true);

    const minResult = calculatePhotoScore({
      technical: makeTechnical({
        width: 120,
        height: 120,
        blurLaplacianVariance: 1,
        dynamicRange: 10,
        clippedHighlightsRatio: 0.5,
        clippedShadowsRatio: 0.4,
        centerToEdgeContrastRatio: 0.1,
      }),
      vision: makeVision({
        faceVisible: false,
        faceVisibilityScore: 0,
        expressionAndEyeContactScore: 0,
        compositionAndFramingScore: 0,
        backgroundScore: 0,
        obstructionsOrGroupScore: 0,
        authenticityScore: 0,
        lightingQualityScore: 0,
      }),
    });
    expect(minResult.score).toBe(1);
    expect(Number.isInteger(minResult.score)).toBe(true);
    expect(minResult.verdict).toBe("Do not use");
  });

  test("handles null or incomplete vision signals safely without crashing or inventing a good score", () => {
    const nullVisionResult = calculatePhotoScore({
      technical: makeTechnical(),
      vision: null,
    });

    expect(nullVisionResult.analysisMode).toBe("code-only");
    expect(nullVisionResult.warning).toBeTruthy();
    expect(Number.isInteger(nullVisionResult.score)).toBe(true);
    expect(nullVisionResult.score).toBeGreaterThanOrEqual(1);
    expect(nullVisionResult.score).toBeLessThanOrEqual(4);
    expect(nullVisionResult.verdict).toBe("Do not use");

    const partialVisionResult = calculatePhotoScore({
      technical: makeTechnical(),
      vision: { faceVisible: true },
    });

    expect(partialVisionResult.analysisMode).toBe("code-only");
    expect(partialVisionResult.score).toBeLessThanOrEqual(4);
    expect(partialVisionResult.verdict).toBe("Do not use");
  });

  test("scores a clean high-quality portrait as Good to use (8-10/10)", () => {
    const result = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision(),
    });

    expect(result.analysisMode).toBe("hybrid");
    expect(result.score).toBeGreaterThanOrEqual(VERDICT_THRESHOLDS.goodToUseMin);
    expect(result.verdict).toBe("Good to use");
    expect(result.appliedCaps).toHaveLength(0);
    expect(result.factors).toHaveLength(9);
    expect(result.fairnessNote).toContain("never penalized");
  });

  test("applies 'Use with changes' threshold for mid-range photos (5-7/10)", () => {
    const result = calculatePhotoScore({
      technical: makeTechnical({ blurLaplacianVariance: 90, width: 640, height: 800 }),
      vision: makeVision({
        faceVisibilityScore: 65,
        expressionAndEyeContactScore: 55,
        compositionAndFramingScore: 60,
        backgroundScore: 45,
        lightingQualityScore: 60,
      }),
    });

    expect(result.score).toBeGreaterThanOrEqual(5);
    expect(result.score).toBeLessThanOrEqual(7);
    expect(result.verdict).toBe("Use with changes");
    expect(result.improvements.length).toBeGreaterThan(0);
  });

  test("caps score at 4/10 when no clear face is visible", () => {
    const result = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision({ faceVisible: false, faceVisibilityScore: 20 }),
    });

    expect(result.score).toBeLessThanOrEqual(4);
    expect(result.verdict).toBe("Do not use");
    expect(result.appliedCaps.some((c) => c.includes("no clear face"))).toBe(true);
  });

  test("caps score at 4/10 for group photos", () => {
    const result = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision({ groupPhoto: true }),
    });

    expect(result.score).toBeLessThanOrEqual(4);
    expect(result.verdict).toBe("Do not use");
    expect(result.appliedCaps.some((c) => c.includes("multiple people"))).toBe(true);
  });

  test("caps score at 4/10 ONLY for sunglasses or face-hiding masks, NOT normal glasses/hijab/turban/cap", () => {
    const sunglassesResult = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision({ sunglassesOrFaceMask: true }),
    });
    expect(sunglassesResult.score).toBeLessThanOrEqual(4);
    expect(sunglassesResult.verdict).toBe("Do not use");

    const glassesOrHeadwearResult = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision({ sunglassesOrFaceMask: false }),
    });
    expect(glassesOrHeadwearResult.score).toBeGreaterThanOrEqual(8);
    expect(glassesOrHeadwearResult.verdict).toBe("Good to use");
  });

  test("safety gate forces 'Do not use' and caps score at 1/10 regardless of quality", () => {
    const result = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision({ safetyFlag: true, safetyReason: "Policy violation" }),
    });

    expect(result.score).toBe(1);
    expect(result.verdict).toBe("Do not use");
    expect(result.appliedCaps.some((c) => c.includes("safety/moderation"))).toBe(true);
  });

  test("fairness: does not penalize darker skin tones with lower meanLuminance when dynamic range is healthy", () => {
    const darkerToneLighting = scoreTechnicalMetrics(
      makeTechnical({
        meanLuminance: 68,
        dynamicRange: 175,
        clippedHighlightsRatio: 0.01,
        clippedShadowsRatio: 0.02,
        centerToEdgeContrastRatio: 1.05,
      })
    );

    expect(darkerToneLighting.exposureFairnessScore).toBeGreaterThanOrEqual(85);
  });

  test("authenticity applies low weight (5%) and avoids AI-generated or fake wording", () => {
    const natural = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision({ heavyFilterOrEdit: false, authenticityScore: 95 }),
    });
    const heavyFilter = calculatePhotoScore({
      technical: makeTechnical(),
      vision: makeVision({ heavyFilterOrEdit: true, authenticityScore: 30 }),
    });

    expect(natural.rawScoreOutOf100 - heavyFilter.rawScoreOutOf100).toBeLessThanOrEqual(5);
    const allText = [
      ...heavyFilter.weaknesses,
      ...heavyFilter.improvements,
      heavyFilter.fairnessNote,
    ]
      .join(" ")
      .toLowerCase();
    expect(allText).not.toContain("ai-generated");
    expect(allText).not.toContain("fake");
  });

  test("ranks 3 compared photos from most likeable to least and explains why", () => {
    const inputBest: ScoringInput = { technical: makeTechnical(), vision: makeVision() };
    const inputMid: ScoringInput = {
      technical: makeTechnical({ blurLaplacianVariance: 85 }),
      vision: makeVision({ backgroundScore: 45, expressionAndEyeContactScore: 55 }),
    };
    const inputWeak: ScoringInput = {
      technical: makeTechnical(),
      vision: makeVision({ sunglassesOrFaceMask: true }),
    };

    const comparison = rankComparedPhotos([
      { label: "Photo A", fileName: "a.jpg", result: calculatePhotoScore(inputWeak) },
      { label: "Photo B", fileName: "b.jpg", result: calculatePhotoScore(inputBest) },
      { label: "Photo C", fileName: "c.jpg", result: calculatePhotoScore(inputMid) },
    ]);

    expect(comparison.rankedPhotos[0].fileName).toBe("b.jpg");
    expect(comparison.rankedPhotos[1].fileName).toBe("c.jpg");
    expect(comparison.rankedPhotos[2].fileName).toBe("a.jpg");
    expect(comparison.rankedPhotos[0].rank).toBe(1);
    expect(comparison.rankedPhotos[0].rankReason).toContain("Ranked #1");
  });
});

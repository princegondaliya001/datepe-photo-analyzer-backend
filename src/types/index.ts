export type Verdict = "Good to use" | "Use with changes" | "Do not use";

export type DisplayedFactorKey =
  | "faceVisibility"
  | "lighting"
  | "blurResolution"
  | "expressionAndEyeContact"
  | "compositionAndFraming"
  | "background"
  | "obstructionsOrGroup"
  | "authenticity"
  | "safety";

export type WeightedFactorKey =
  | "faceVisibility"
  | "lightingBlurResolution"
  | "expressionAndEyeContact"
  | "compositionAndFraming"
  | "background"
  | "obstructionsOrGroup"
  | "authenticity";

export interface TechnicalMetrics {
  width: number;
  height: number;
  aspectRatio: number;
  megapixels: number;
  blurLaplacianVariance: number;
  meanLuminance: number;
  dynamicRange: number;
  clippedHighlightsRatio: number;
  clippedShadowsRatio: number;
  centerToEdgeContrastRatio: number;
}

export interface VisionSignals {
  faceVisible: boolean;
  /** Estimated 0-100 score for face clarity and unoccluded visibility. */
  faceVisibilityScore: number;
  /** Approximate fraction of frame height occupied by the face/head (0 to 1). */
  faceSizeRatio: number;
  /** True ONLY for sunglasses or a mask hiding the face (never normal glasses, hijab, turban, or cap). */
  sunglassesOrFaceMask: boolean;
  /** True when multiple people appear and it is unclear who the profile belongs to. */
  groupPhoto: boolean;
  /** Natural, friendly expression and open eye contact score (0-100). */
  expressionAndEyeContactScore: number;
  /** Framing and pose quality score (0-100), considering headroom, crop, and face size. */
  compositionAndFramingScore: number;
  /** Cleanliness and non-distracting background score (0-100). */
  backgroundScore: number;
  /** Score (0-100) for lack of distracting obstructions or group-photo ambiguity. */
  obstructionsOrGroupScore: number;
  /** Score (0-100) based ONLY on signs of heavy filter or unnatural edit (100 = natural, low = heavily filtered). */
  authenticityScore: number;
  /** True if heavy filter, extreme skin smoothing, or unnatural edit is detected. */
  heavyFilterOrEdit: boolean;
  /** Vision estimate of subject lighting evenness (0-100), combined fairly with sharp dynamic range. */
  lightingQualityScore: number;
  /** Safety & moderation gate: true if unsafe, explicit, violent, or underage/policy-violating content. */
  safetyFlag: boolean;
  safetyReason: string | null;
}

export interface ScoringInput {
  technical: TechnicalMetrics;
  vision?: Partial<VisionSignals> | null;
  visionWarning?: string;
}

export interface FactorBreakdownItem {
  key: DisplayedFactorKey;
  label: string;
  scoreOutOf10: number;
  scoreOutOf100: number;
  weightedGroup: WeightedFactorKey | "safetyGate";
  weightPercent: number;
  summary: string;
}

export interface ScoringResult {
  analysisMode: "hybrid" | "code-only";
  warning: string | null;
  score: number;
  rawScoreOutOf100: number;
  verdict: Verdict;
  appliedCaps: string[];
  factors: FactorBreakdownItem[];
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  fairnessNote: string;
  technicalSummary: TechnicalMetrics;
}

export interface ComparedPhotoInput {
  label: string;
  fileName: string;
  result: ScoringResult;
}

export interface RankedPhotoItem {
  rank: number;
  label: string;
  fileName: string;
  result: ScoringResult;
  rankReason: string;
}

export interface CompareResult {
  rankedPhotos: RankedPhotoItem[];
  summary: string;
  fairnessNote: string;
}

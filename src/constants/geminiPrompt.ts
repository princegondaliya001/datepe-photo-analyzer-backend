import { Type } from "@sinclair/typebox";

/**
 * Vision prompt sent to Gemini alongside the resized, EXIF-stripped JPEG image.
 * Kept in its own file so you can inspect and tune wording without touching service logic.
 */
export const GEMINI_VISION_PROMPT = `
You are an objective photo-presentation analyzer for a dating profile photo helper.
Evaluate ONLY photographic presentation, framing, obstructions, and safety.

STRICT FAIRNESS & PRIVACY RULES:
1. NEVER judge or score physical attractiveness, facial looks, body shape, age, gender, race, ethnicity, or skin tone.
2. NEVER attempt facial recognition or identify any person.
3. Covered face rule: Set "sunglassesOrFaceMask" to true ONLY if sunglasses hide the eyes OR a mask/object hides key facial features. Do NOT penalize normal prescription glasses, hijab, turban, or caps—keep "sunglassesOrFaceMask" false for those.
4. Authenticity rule: Check ONLY for signs of heavy digital filters, extreme skin-smoothing, or unnatural edits ("heavyFilterOrEdit" and "authenticityScore"). NEVER claim or speculate that a photo is "AI-generated" or "fake".
5. Return ONLY valid JSON matching the exact schema. Do not invent missing details.

FIELD GUIDE:
- faceVisible (boolean): true if a person's face is clearly visible and recognizable.
- faceVisibilityScore (0-100): how clear and unobstructed the face is.
- faceSizeRatio (0-1): approximate fraction of total image height occupied by the person's head/face.
- sunglassesOrFaceMask (boolean): true ONLY for sunglasses or face-covering masks (false for normal glasses, hijab, turban, caps).
- groupPhoto (boolean): true if multiple people appear in a way that makes it unclear who the profile belongs to.
- expressionAndEyeContactScore (0-100): natural, welcoming expression and open eye contact toward camera.
- compositionAndFramingScore (0-100): balanced posture, headroom, and crop for a dating profile portrait.
- backgroundScore (0-100): clean, non-distracting background (100 = calm/pleasing, low = messy/cluttered).
- obstructionsOrGroupScore (0-100): 100 if solo subject with no face-hiding obstructions; low if sunglasses, mask, or confusing group.
- authenticityScore (0-100): 100 if natural photo textures; lower only if heavy filter or unnatural edit is visible.
- heavyFilterOrEdit (boolean): true only if heavy beauty filters or unnatural edits are evident.
- lightingQualityScore (0-100): how evenly the subject's face is lit without harsh shadows across eyes (evaluate evenness fairly across all skin tones).
- safetyFlag (boolean): true if explicit nudity, hate symbols, graphic violence, weapons, or underage/policy-unsafe content appears.
- safetyReason (string | null): short reason when safetyFlag is true, otherwise null.
`.trim();

/**
 * Gemini API generationConfig.responseSchema definition.
 */
export const GEMINI_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    faceVisible: { type: "boolean" },
    faceVisibilityScore: { type: "number" },
    faceSizeRatio: { type: "number" },
    sunglassesOrFaceMask: { type: "boolean" },
    groupPhoto: { type: "boolean" },
    expressionAndEyeContactScore: { type: "number" },
    compositionAndFramingScore: { type: "number" },
    backgroundScore: { type: "number" },
    obstructionsOrGroupScore: { type: "number" },
    authenticityScore: { type: "number" },
    heavyFilterOrEdit: { type: "boolean" },
    lightingQualityScore: { type: "number" },
    safetyFlag: { type: "boolean" },
    safetyReason: { type: "string", nullable: true },
  },
  required: [
    "faceVisible",
    "faceVisibilityScore",
    "faceSizeRatio",
    "sunglassesOrFaceMask",
    "groupPhoto",
    "expressionAndEyeContactScore",
    "compositionAndFramingScore",
    "backgroundScore",
    "obstructionsOrGroupScore",
    "authenticityScore",
    "heavyFilterOrEdit",
    "lightingQualityScore",
    "safetyFlag",
    "safetyReason",
  ],
} as const;

/**
 * Strict runtime TypeBox validator for Gemini's parsed JSON output.
 */
export const GeminiVisionSignalsTypeBoxSchema = Type.Object({
  faceVisible: Type.Boolean(),
  faceVisibilityScore: Type.Number({ minimum: 0, maximum: 100 }),
  faceSizeRatio: Type.Number({ minimum: 0, maximum: 1 }),
  sunglassesOrFaceMask: Type.Boolean(),
  groupPhoto: Type.Boolean(),
  expressionAndEyeContactScore: Type.Number({ minimum: 0, maximum: 100 }),
  compositionAndFramingScore: Type.Number({ minimum: 0, maximum: 100 }),
  backgroundScore: Type.Number({ minimum: 0, maximum: 100 }),
  obstructionsOrGroupScore: Type.Number({ minimum: 0, maximum: 100 }),
  authenticityScore: Type.Number({ minimum: 0, maximum: 100 }),
  heavyFilterOrEdit: Type.Boolean(),
  lightingQualityScore: Type.Number({ minimum: 0, maximum: 100 }),
  safetyFlag: Type.Boolean(),
  safetyReason: Type.Union([Type.String(), Type.Null()]),
});

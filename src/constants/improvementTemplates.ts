import type { DisplayedFactorKey } from "@/types";

export const FACTOR_LABELS: Record<DisplayedFactorKey, string> = {
  faceVisibility: "Face visibility",
  lighting: "Lighting",
  blurResolution: "Blur & resolution",
  expressionAndEyeContact: "Expression & eye contact",
  compositionAndFraming: "Composition & framing",
  background: "Background",
  obstructionsOrGroup: "Obstructions / group photo",
  authenticity: "Authenticity",
  safety: "Safety",
};

export const STRENGTH_TEMPLATES: Record<DisplayedFactorKey, string> = {
  faceVisibility: "Your face is clear, sharp, and immediately recognizable.",
  lighting: "Even lighting with healthy contrast preserves natural detail without harsh clipping.",
  blurResolution: "Crisp focus and high pixel resolution hold up well on mobile screens.",
  expressionAndEyeContact: "Warm, natural expression and clear eye contact build instant trust.",
  compositionAndFraming: "Balanced framing keeps you centered as the clear focal point.",
  background: "Clean, uncluttered background keeps attention on you.",
  obstructionsOrGroup: "Single-subject framing with no face-hiding obstructions.",
  authenticity: "Natural tones and textures without heavy filters or over-editing.",
  safety: "Passes all community safety and moderation guidelines.",
};

export const WEAKNESS_TEMPLATES: Record<DisplayedFactorKey, string> = {
  faceVisibility: "Your face is too small, shadowed, turned away, or partially hidden.",
  lighting: "Uneven exposure or clipped shadows/highlights reduce clarity on your features.",
  blurResolution: "Noticeable motion blur or low resolution softens the image.",
  expressionAndEyeContact: "Looking away from camera or a tense expression lowers approachability.",
  compositionAndFraming: "Tight cropping, awkward headroom, or distant framing weakens impact.",
  background: "Busy or distracting objects in the background pull focus away from you.",
  obstructionsOrGroup: "Sunglasses, a face-covering mask, or multiple people create ambiguity.",
  authenticity: "Heavy filters or strong smoothing reduce natural skin and texture detail.",
  safety: "Photo triggered a safety or moderation flag and cannot be used on a profile.",
};

export const IMPROVEMENT_TEMPLATES: Record<DisplayedFactorKey, string> = {
  faceVisibility: "Step closer or crop so your face covers roughly 20–45% of the frame with both eyes clear.",
  lighting: "Face a soft window or shaded outdoor light so your features are evenly lit without blown highlights.",
  blurResolution: "Use the rear phone camera (not a compressed screenshot) and hold steady for crisp focus.",
  expressionAndEyeContact: "Look toward the lens with a relaxed, genuine smile to boost approachability (+1 to +2 points).",
  compositionAndFraming: "Frame from chest-up or waist-up with comfortable headroom rather than an extreme crop.",
  background: "Retake against a simple wall, cafe, park, or clean neutral setting with fewer distractions.",
  obstructionsOrGroup: "Upload a solo photo without sunglasses or a mask hiding your face (normal glasses, hijab, turban, and caps are completely fine).",
  authenticity: "Export the unedited original without beauty filters or heavy presets so textures stay natural.",
  safety: "Replace this image with a clean, policy-compliant portrait suitable for a public dating profile.",
};

export const CAP_EXPLANATIONS = {
  noClearFace: "Score capped at 4/10 because no clear face is visible.",
  groupPhoto: "Score capped at 4/10 because multiple people appear without a clear single subject.",
  sunglassesOrFaceMask: "Score capped at 4/10 because sunglasses or a mask hides key facial features.",
  safetyFlag: "Verdict set to 'Do not use' and score capped at 1/10 due to safety/moderation flag.",
} as const;

export const FAIRNESS_NOTE =
  "Fairness guarantee: DatePe scores only photo presentation and technical quality—never looks, attractiveness, age, gender, race, or skin tone. " +
  "Normal prescription glasses, hijab, turban, and caps are never penalized; only sunglasses or face-covering masks trigger an obstruction cap. " +
  "Exposure checks evaluate dynamic range, clipping, and subject-to-background contrast rather than a fixed brightness target, ensuring darker skin tones are scored fairly. " +
  "No facial recognition or identity matching is used.";

import { Value } from "@sinclair/typebox/value";
import { ENV } from "@/config/env";
import {
  GEMINI_CONFIG,
  GEMINI_RESPONSE_SCHEMA,
  GEMINI_VISION_PROMPT,
  GeminiVisionSignalsTypeBoxSchema,
} from "@/constants";
import { safeParseJson } from "@/common";
import type { VisionSignals } from "@/types";

export interface GeminiAnalysisOutcome {
  vision: VisionSignals | null;
  warning?: string;
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

export class GeminiService {
  private static async callOnce(jpegBuffer: Buffer): Promise<VisionSignals> {
    const endpoint = `${GEMINI_CONFIG.apiBaseUrl}/${encodeURIComponent(
      GEMINI_CONFIG.model
    )}:generateContent`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GEMINI_CONFIG.timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": ENV.GEMINI_API_KEY,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: GEMINI_VISION_PROMPT },
                {
                  inlineData: {
                    mimeType: "image/jpeg",
                    data: jpegBuffer.toString("base64"),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: GEMINI_RESPONSE_SCHEMA,
            temperature: 0.1,
          },
        }),
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        const parsedError = safeParseJson(bodyText) as GeminiApiResponse | null;
        const message = parsedError?.error?.message || bodyText.slice(0, 320);
        throw new Error(`Gemini HTTP ${response.status}: ${message}`);
      }

      const payload = (await response.json()) as GeminiApiResponse;
      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error("Gemini returned an empty response body.");
      }

      const parsed = safeParseJson(rawText);
      if (!parsed || !Value.Check(GeminiVisionSignalsTypeBoxSchema, parsed)) {
        const errors = parsed
          ? [...Value.Errors(GeminiVisionSignalsTypeBoxSchema, parsed)]
              .map((e) => `${e.path} ${e.message}`)
              .join("; ")
          : "Malformed JSON";
        throw new Error(`Gemini JSON failed schema validation: ${errors}`);
      }

      return parsed as VisionSignals;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Calls Gemini Vision with a timeout and 1 automatic retry.
   * On missing API key or failure/invalid JSON after retry, returns null + warning
   * so the scorer can produce a labelled partial (code-only) result without inventing scores.
   */
  static async analyzeImage(jpegBuffer: Buffer): Promise<GeminiAnalysisOutcome> {
    if (!ENV.GEMINI_API_KEY.trim()) {
      return {
        vision: null,
        warning:
          "GEMINI_API_KEY is not configured. Returned a labelled code-only technical analysis without inventing vision scores.",
      };
    }

    let lastError = "Unknown vision error";
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const vision = await this.callOnce(jpegBuffer);
        return { vision };
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Vision request failed";
      }
    }

    return {
      vision: null,
      warning: `Vision model unavailable or returned invalid output after retry (${lastError}). Returned a labelled code-only result without inventing vision scores.`,
    };
  }
}

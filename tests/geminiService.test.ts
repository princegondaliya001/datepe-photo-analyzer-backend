import sharp from "sharp";
import { AnalyzeService } from "@/services/analyze.service";

jest.mock("@/config/env", () => ({
  ENV: {
    GEMINI_API_KEY: "test-gemini-api-key",
  },
}));

describe("GeminiService timeout, retry & invalid JSON safety", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test("retries once and returns labelled code-only partial result when Gemini returns invalid JSON", async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "{not-valid-json" }] } }],
      }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const img = await sharp({
      create: { width: 800, height: 1000, channels: 3, background: { r: 100, g: 120, b: 140 } },
    })
      .jpeg()
      .toBuffer();

    const result = await AnalyzeService.analyzeSingle({
      buffer: img,
      mimeType: "image/jpeg",
      fileName: "test.jpg",
    });

    // Called twice: initial attempt + 1 retry
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.analysisMode).toBe("code-only");
    expect(result.warning).toContain("code-only");
    expect(result.score).toBeLessThanOrEqual(4);
    expect(result.technicalSummary.width).toBe(800);
    expect(result.technicalSummary.height).toBe(1000);
  });
});

jest.mock("@/config/env", () => ({
  ENV: {
    GEMINI_API_KEY: "",
  },
}));

import sharp from "sharp";
import { createServer } from "@/server";

describe("Fastify API Routes (/health, /analyze, /analyze/compare)", () => {
  test("GET /health, POST /analyze (HEIC 400 + JPEG code-only 200), and POST /analyze/compare (3 photos)", async () => {
    const server = await createServer();
    const baseUrl = await server.listen({ port: 0, host: "127.0.0.1" });

    try {
      const healthRes = await fetch(`${baseUrl}/health`);
      expect(healthRes.status).toBe(200);
      expect(await healthRes.json()).toEqual({ status: "ok" });

      // 1. HEIC rejection
      const heicForm = new FormData();
      heicForm.append("photo", new Blob([Buffer.from("fake-heic")], { type: "image/heic" }), "iphone.heic");
      const heicRes = await fetch(`${baseUrl}/analyze`, { method: "POST", body: heicForm });
      expect(heicRes.status).toBe(400);
      const heicJson = (await heicRes.json()) as { error: string };
      expect(heicJson.error).toContain("HEIC");

      // 2. Valid JPEG single analyze (code-only when GEMINI_API_KEY is empty)
      const jpegBuf = await sharp({
        create: { width: 900, height: 1200, channels: 3, background: { r: 140, g: 120, b: 110 } },
      })
        .jpeg()
        .toBuffer();

      const singleForm = new FormData();
      singleForm.append("photo", new Blob([new Uint8Array(jpegBuf)], { type: "image/jpeg" }), "portrait.jpg");
      const okRes = await fetch(`${baseUrl}/analyze`, { method: "POST", body: singleForm });
      expect(okRes.status).toBe(200);
      const okJson = (await okRes.json()) as {
        analysisMode: string;
        score: number;
        technicalSummary: { width: number; height: number };
      };
      expect(okJson.analysisMode).toBe("code-only");
      expect(okJson.technicalSummary.width).toBe(900);
      expect(okJson.technicalSummary.height).toBe(1200);
      expect(okJson.score).toBeGreaterThanOrEqual(1);
      expect(okJson.score).toBeLessThanOrEqual(4);

      // 3. Compare 3 photos
      const compareForm = new FormData();
      compareForm.append("photos", new Blob([new Uint8Array(jpegBuf)], { type: "image/jpeg" }), "p1.jpg");
      compareForm.append("photos", new Blob([new Uint8Array(jpegBuf)], { type: "image/jpeg" }), "p2.jpg");
      compareForm.append("photos", new Blob([new Uint8Array(jpegBuf)], { type: "image/jpeg" }), "p3.jpg");
      const compareRes = await fetch(`${baseUrl}/analyze/compare`, { method: "POST", body: compareForm });
      expect(compareRes.status).toBe(200);
      const compareJson = (await compareRes.json()) as { rankedPhotos: Array<{ rank: number }> };
      expect(compareJson.rankedPhotos).toHaveLength(3);
      expect(compareJson.rankedPhotos.map((p) => p.rank)).toEqual([1, 2, 3]);
    } finally {
      await server.close();
    }
  });
});

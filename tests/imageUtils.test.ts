import sharp from "sharp";
import { prepareImageAndMetrics } from "@/utils";
import { BadRequestError } from "@/classes/CustomError";

describe("sharp Image Preparation & Metrics", () => {
  test("computes raw technical metrics, resizes <= 1024, and strips EXIF metadata", async () => {
    // Create a synthetic 1600x1200 JPEG with EXIF metadata
    const inputWithExif = await sharp({
      create: {
        width: 1600,
        height: 1200,
        channels: 3,
        background: { r: 120, g: 130, b: 140 },
      },
    })
      .withMetadata({ exif: { IFD0: { Make: "TestPhoneCamera" } } })
      .jpeg()
      .toBuffer();

    const { geminiJpegBuffer, technical } = await prepareImageAndMetrics(
      inputWithExif,
      "image/jpeg",
      "selfie.jpg"
    );

    expect(technical.width).toBe(1600);
    expect(technical.height).toBe(1200);
    expect(technical.aspectRatio).toBe(1.33);
    expect(typeof technical.blurLaplacianVariance).toBe("number");
    expect(typeof technical.dynamicRange).toBe("number");

    const outMeta = await sharp(geminiJpegBuffer).metadata();
    expect(outMeta.width).toBeLessThanOrEqual(1024);
    expect(outMeta.height).toBeLessThanOrEqual(1024);
    expect(outMeta.exif).toBeUndefined();
  });

  test("rejects HEIC/HEIF uploads with a clear BadRequestError", async () => {
    const fakeBuffer = Buffer.from("not-real-heic");
    await expect(
      prepareImageAndMetrics(fakeBuffer, "image/heic", "iphone.heic")
    ).rejects.toThrow(BadRequestError);
  });
});

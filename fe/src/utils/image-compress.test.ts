import { describe, expect, it } from "bun:test";
import {
  calculateScaledDimensions,
  resolveSkillIconPreviewSrc,
  toWebpFilename,
} from "./image-compress";

describe("image-compress helpers", () => {
  it("calculates proportional scaled dimensions without upscaling small images", () => {
    expect(calculateScaledDimensions(1024, 512, 256)).toEqual({
      width: 256,
      height: 128,
      scale: 0.25,
    });
    expect(calculateScaledDimensions(180, 120, 256)).toEqual({
      width: 180,
      height: 120,
      scale: 1,
    });
  });

  it("normalizes uploaded filenames to clean .webp names", () => {
    expect(toWebpFilename("TypeScript Logo (v5).png")).toBe(
      "TypeScript-Logo-v5.webp",
    );
    expect(toWebpFilename("   .jpg", "skill-icon")).toBe("skill-icon.webp");
  });

  it("resolves R2 skillImage URLs to internal proxy preview URLs while preserving local/blob URLs", () => {
    expect(
      resolveSkillIconPreviewSrc(
        "https://pub-123.r2.dev/skillImage/react-abc.webp",
      ),
    ).toBe("/api/files/preview?key=skillImage%2Freact-abc.webp");
    expect(resolveSkillIconPreviewSrc("/images/.png")).toBe("/images/logo.png");
    expect(
      resolveSkillIconPreviewSrc("blob:http://localhost:3000/abc-123"),
    ).toBe("blob:http://localhost:3000/abc-123");
    expect(
      resolveSkillIconPreviewSrc("https://cdn.example.com/custom-icon.png"),
    ).toBe("https://cdn.example.com/custom-icon.png");
    expect(resolveSkillIconPreviewSrc(null)).toBe("");
  });
});

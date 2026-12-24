import { describe, expect, test } from 'bun:test';
import {
  decodePngToRgba,
  detectImageFormat,
  flattenRgbaOnWhiteToRgb,
  isSharpAvailable,
  parseJpegDimensions,
} from '@/utils/image-codec.util';
import sharp from 'sharp';

describe('Pure-JS Image Codec (Cloudflare Workers fallback)', () => {
  test('isSharpAvailable detects native sharp vs worker shim null', () => {
    expect(isSharpAvailable(sharp)).toBe(true);
    expect(isSharpAvailable(null)).toBe(false);
  });

  test('detectImageFormat & parseJpegDimensions extract exact JPEG dimensions without sharp', async () => {
    const jpegBuf = await sharp({
      create: { width: 120, height: 80, channels: 3, background: { r: 10, g: 120, b: 200 } },
    })
      .jpeg({ quality: 85 })
      .toBuffer();

    expect(detectImageFormat(jpegBuf)).toBe('jpeg');
    expect(parseJpegDimensions(jpegBuf)).toEqual({ width: 120, height: 80 });
  });

  test('decodePngToRgba & flattenRgbaOnWhiteToRgb decode RGBA PNG accurately without sharp', async () => {
    const pngBuf = await sharp({
      create: {
        width: 16,
        height: 12,
        channels: 4,
        background: { r: 0, g: 100, b: 200, alpha: 0.5 },
      },
    })
      .png()
      .toBuffer();

    expect(detectImageFormat(pngBuf)).toBe('png');
    const decoded = decodePngToRgba(pngBuf);
    expect(decoded).not.toBeNull();
    expect(decoded?.width).toBe(16);
    expect(decoded?.height).toBe(12);
    expect(decoded?.rgba.length).toBe(16 * 12 * 4);

    const rgb = flattenRgbaOnWhiteToRgb(decoded!.rgba, decoded!.width, decoded!.height);
    expect(rgb.length).toBe(16 * 12 * 3);
    // 50% alpha blended over white (255,255,255) -> ~(128, 178, 228)
    expect(rgb[0]).toBeGreaterThanOrEqual(126);
    expect(rgb[0]).toBeLessThanOrEqual(130);
    expect(rgb[1]).toBeGreaterThanOrEqual(176);
    expect(rgb[1]).toBeLessThanOrEqual(180);
    expect(rgb[2]).toBeGreaterThanOrEqual(226);
    expect(rgb[2]).toBeLessThanOrEqual(230);
  });

  test('detectImageFormat detects WebP and rejects invalid buffers safely', async () => {
    const webpBuf = await sharp({
      create: { width: 8, height: 8, channels: 3, background: { r: 255, g: 0, b: 0 } },
    })
      .webp()
      .toBuffer();

    expect(detectImageFormat(webpBuf)).toBe('webp');
    expect(parseJpegDimensions(webpBuf)).toBeNull();
    expect(decodePngToRgba(webpBuf)).toBeNull();
    expect(detectImageFormat(Buffer.from('not-an-image'))).toBe('unknown');
  });
});

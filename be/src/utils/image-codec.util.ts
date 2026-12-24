import { inflateSync } from 'node:zlib';

export type DetectedImageFormat = 'jpeg' | 'png' | 'webp' | 'unknown';

export interface DecodedRgbaImage {
  width: number;
  height: number;
  rgba: Buffer;
}

/** Memeriksa apakah modul `sharp` native tersedia (true di Bun/Node, false di Cloudflare Workers). */
export function isSharpAvailable(sharpMod: unknown): sharpMod is typeof import('sharp') {
  return typeof sharpMod === 'function';
}

/** Deteksi format gambar berdasarkan magic bytes header. */
export function detectImageFormat(bytes: Buffer): DetectedImageFormat {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return 'unknown';
}

/**
 * Mengekstrak lebar & tinggi JPEG langsung dari marker SOF (pure-JS, tanpa native addon)
 * agar buffer JPEG dapat disematkan langsung ke PDF sebagai `/Filter /DCTDecode`.
 */
export function parseJpegDimensions(bytes: Buffer): { width: number; height: number } | null {
  if (detectImageFormat(bytes) !== 'jpeg') return null;

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;

    const marker = bytes[offset];
    offset += 1;

    // Standalone markers tanpa panjang segment
    if (
      marker === 0xd8 ||
      marker === 0xd9 ||
      (marker >= 0xd0 && marker <= 0xd7) ||
      marker === 0x01
    ) {
      continue;
    }
    if (offset + 2 > bytes.length) break;

    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) break;

    const isSofMarker =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSofMarker && segmentLength >= 7) {
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      if (width > 0 && height > 0) {
        return { width, height };
      }
      return null;
    }

    offset += segmentLength;
  }

  return null;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Dekoder PNG pure-JS berbasis `node:zlib` (kompatibel 100% dengan Cloudflare Workers `nodejs_compat`).
 * Mendukung PNG non-interlaced 8-bit dengan color type 0 (Gray), 2 (RGB), 3 (Indexed), 4 (Gray+Alpha), 6 (RGBA).
 */
export function decodePngToRgba(bytes: Buffer): DecodedRgbaImage | null {
  if (detectImageFormat(bytes) !== 'png') return null;

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = -1;
  let interlace = 0;
  let palette: Buffer | null = null;
  let trns: Buffer | null = null;
  const idatChunks: Buffer[] = [];

  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) break;

    const chunkData = bytes.subarray(dataStart, dataEnd);
    if (type === 'IHDR' && length >= 13) {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8] ?? 0;
      colorType = chunkData[9] ?? -1;
      interlace = chunkData[12] ?? 0;
    } else if (type === 'PLTE') {
      palette = chunkData;
    } else if (type === 'tRNS') {
      trns = chunkData;
    } else if (type === 'IDAT') {
      idatChunks.push(chunkData);
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0 || bitDepth !== 8 || interlace !== 0 || idatChunks.length === 0) {
    return null;
  }
  // Cegah OOM pada Workers untuk gambar ekstrem (> 16 MP)
  if (width * height > 16_000_000) return null;

  const channelsByType: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsByType[colorType];
  if (!channels) return null;

  let inflated: Buffer;
  try {
    inflated = inflateSync(Buffer.concat(idatChunks));
  } catch {
    return null;
  }

  const stride = width * channels;
  if (inflated.length < height * (stride + 1)) return null;

  const reconstructed = Buffer.allocUnsafe(height * stride);
  const bpp = channels;

  for (let y = 0; y < height; y += 1) {
    const filterType = inflated[y * (stride + 1)] ?? 0;
    const srcRowOffset = y * (stride + 1) + 1;
    const dstRowOffset = y * stride;

    for (let x = 0; x < stride; x += 1) {
      const raw = inflated[srcRowOffset + x] ?? 0;
      const a = x >= bpp ? (reconstructed[dstRowOffset + x - bpp] ?? 0) : 0;
      const b = y > 0 ? (reconstructed[dstRowOffset - stride + x] ?? 0) : 0;
      const c = y > 0 && x >= bpp ? (reconstructed[dstRowOffset - stride + x - bpp] ?? 0) : 0;

      let value = raw;
      if (filterType === 1) value = (raw + a) & 0xff;
      else if (filterType === 2) value = (raw + b) & 0xff;
      else if (filterType === 3) value = (raw + ((a + b) >> 1)) & 0xff;
      else if (filterType === 4) value = (raw + paethPredictor(a, b, c)) & 0xff;

      reconstructed[dstRowOffset + x] = value;
    }
  }

  const rgba = Buffer.allocUnsafe(width * height * 4);
  if (colorType === 6) {
    reconstructed.copy(rgba);
    return { width, height, rgba };
  }

  for (let i = 0; i < width * height; i += 1) {
    const dst = i * 4;
    if (colorType === 2) {
      const src = i * 3;
      const r = reconstructed[src] ?? 0;
      const g = reconstructed[src + 1] ?? 0;
      const b = reconstructed[src + 2] ?? 0;
      const isTransparent =
        trns &&
        trns.length >= 6 &&
        trns.readUInt16BE(0) === r &&
        trns.readUInt16BE(2) === g &&
        trns.readUInt16BE(4) === b;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = isTransparent ? 0 : 255;
    } else if (colorType === 0) {
      const gray = reconstructed[i] ?? 0;
      const isTransparent = trns && trns.length >= 2 && trns.readUInt16BE(0) === gray;
      rgba[dst] = gray;
      rgba[dst + 1] = gray;
      rgba[dst + 2] = gray;
      rgba[dst + 3] = isTransparent ? 0 : 255;
    } else if (colorType === 4) {
      const src = i * 2;
      const gray = reconstructed[src] ?? 0;
      rgba[dst] = gray;
      rgba[dst + 1] = gray;
      rgba[dst + 2] = gray;
      rgba[dst + 3] = reconstructed[src + 1] ?? 255;
    } else if (colorType === 3 && palette) {
      const idx = reconstructed[i] ?? 0;
      const p = idx * 3;
      rgba[dst] = palette[p] ?? 0;
      rgba[dst + 1] = palette[p + 1] ?? 0;
      rgba[dst + 2] = palette[p + 2] ?? 0;
      rgba[dst + 3] = trns && idx < trns.length ? (trns[idx] ?? 255) : 255;
    }
  }

  return { width, height, rgba };
}

/** Meratakan buffer RGBA ke atas latar putih `#FFFFFF` menghasilkan buffer RGB (3 byte/piksel). */
export function flattenRgbaOnWhiteToRgb(rgba: Buffer, width: number, height: number): Buffer {
  const pixelCount = width * height;
  const rgb = Buffer.allocUnsafe(pixelCount * 3);
  for (let i = 0; i < pixelCount; i += 1) {
    const src = i * 4;
    const dst = i * 3;
    const a = (rgba[src + 3] ?? 255) / 255;
    const inv = 1 - a;
    rgb[dst] = Math.round((rgba[src] ?? 0) * a + 255 * inv);
    rgb[dst + 1] = Math.round((rgba[src + 1] ?? 0) * a + 255 * inv);
    rgb[dst + 2] = Math.round((rgba[src + 2] ?? 0) * a + 255 * inv);
  }
  return rgb;
}

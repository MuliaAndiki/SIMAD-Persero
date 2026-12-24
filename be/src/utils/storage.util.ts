import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '@/http/error';
import { detectImageFormat, isSharpAvailable } from '@/utils/image-codec.util';
import sharp from 'sharp';

/**
 * Utilitas validasi, optimasi media, dan penamaan file untuk penyimpanan backend.
 *
 * Batasan upload:
 * - Tipe: PDF, JPG, JPEG, PNG, WebP
 * - Maksimal 1 MB
 */

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const MAX_FILE_SIZE = 1 * 1024 * 1024; // 1 MB
export const MAX_FILE_SIZE_LABEL = '1 MB';

export const DEFAULT_WEBP_MAX_DIMENSION = 1024;
export const AVATAR_WEBP_MAX_DIMENSION = 512;
export const SKILL_ICON_WEBP_MAX_DIMENSION = 256;
export const SIGNATURE_WEBP_MAX_DIMENSION = 800;
export const TEMPLATE_WEBP_MAX_DIMENSION = 2048;
export const AVATAR_TARGET_MAX_BYTES = 50 * 1024; // ~50 KB untuk foto profil seringkas mungkin
export const SKILL_ICON_TARGET_MAX_BYTES = 50 * 1024; // ~50 KB target maksimal untuk icon skill .webp

const DEFAULT_WEBP_QUALITY = 75;
const AVATAR_WEBP_QUALITY = 60;
const SKILL_ICON_WEBP_QUALITY = 75;
const SIGNATURE_WEBP_QUALITY = 75;
const TEMPLATE_WEBP_QUALITY = 92;

export interface OptimizeUploadedMediaOptions {
  maxDimension?: number;
  quality?: number;
  alphaQuality?: number;
  targetMaxBytes?: number;
  smartSubsample?: boolean;
  preset?: 'default' | 'photo' | 'picture' | 'drawing' | 'icon' | 'text';
}

const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'uploads');

export function getExtensionFromMime(mimeType: string): string {
  switch (mimeType) {
    case 'application/pdf':
      return 'pdf';
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      return 'bin';
  }
}

export function inferMimeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.pdf':
      return 'application/pdf';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    default:
      return 'application/octet-stream';
  }
}

/**
 * Optimasi gambar ke format WebP seefisien mungkin (mempertahankan transparansi & orientasi EXIF).
 * Menurunkan kualitas/dimensi secara bertahap bila target ukuran masih terlampaui.
 * File non-gambar (PDF) dikembalikan apa adanya.
 */
export async function optimizeUploadedMedia(
  buffer: Buffer,
  mimeType: string,
  maxDimensionOrOptions: number | OptimizeUploadedMediaOptions = DEFAULT_WEBP_MAX_DIMENSION,
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (mimeType === 'application/pdf') {
    return { buffer, mimeType };
  }

  // Di Cloudflare Workers (`sharp` native tidak tersedia): validasi magic bytes gambar
  // dan teruskan buffer langsung ke R2 (frontend sudah melakukan kompresi <= 1 MB).
  if (!isSharpAvailable(sharp)) {
    const detected = detectImageFormat(buffer);
    if (detected === 'unknown') {
      throw new AppError(422, 'File gambar tidak valid atau format tidak didukung');
    }
    const resolvedMime =
      detected === 'jpeg' ? 'image/jpeg' : detected === 'png' ? 'image/png' : 'image/webp';
    return { buffer, mimeType: resolvedMime };
  }

  const opts: OptimizeUploadedMediaOptions =
    typeof maxDimensionOrOptions === 'number'
      ? { maxDimension: maxDimensionOrOptions }
      : maxDimensionOrOptions;

  const baseMaxDimension = opts.maxDimension ?? DEFAULT_WEBP_MAX_DIMENSION;
  const initialQuality = opts.quality ?? DEFAULT_WEBP_QUALITY;
  const alphaQuality = opts.alphaQuality ?? 75;
  const targetMaxBytes = Math.min(opts.targetMaxBytes ?? MAX_FILE_SIZE, MAX_FILE_SIZE);
  const smartSubsample = opts.smartSubsample ?? true;
  const preset = opts.preset ?? 'default';

  try {
    const sourceMeta = await sharp(buffer).metadata();
    const isAlreadyBoundedWebp =
      sourceMeta.format === 'webp' &&
      (sourceMeta.width ?? 0) <= baseMaxDimension &&
      (sourceMeta.height ?? 0) <= baseMaxDimension;

    const qualityCandidates = Array.from(
      new Set(
        [initialQuality, Math.min(initialQuality, 55), 42, 30, 22].filter(
          (q) => q <= initialQuality,
        ),
      ),
    );

    const encodeWebp = (dim: number, quality: number) =>
      sharp(buffer)
        .rotate()
        .resize(dim, dim, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({
          quality,
          alphaQuality,
          effort: 6,
          smartSubsample,
          preset,
        })
        .toBuffer();

    let bestBuffer = await encodeWebp(baseMaxDimension, initialQuality);

    for (const q of qualityCandidates.slice(1)) {
      if (bestBuffer.length <= targetMaxBytes) break;
      const candidate = await encodeWebp(baseMaxDimension, q);
      if (candidate.length < bestBuffer.length) {
        bestBuffer = candidate;
      }
    }

    // Jika masih melebihi target setelah penurunan kualitas, perkecil dimensi sekali lagi agar ringkas.
    if (bestBuffer.length > targetMaxBytes && baseMaxDimension > 256) {
      const reducedDims = [Math.round(baseMaxDimension * 0.75), 256].filter(
        (d) => d >= 256 && d < baseMaxDimension,
      );
      for (const dim of reducedDims) {
        if (bestBuffer.length <= targetMaxBytes) break;
        const candidate = await encodeWebp(dim, Math.min(initialQuality, 45));
        if (candidate.length < bestBuffer.length) {
          bestBuffer = candidate;
        }
      }
    }

    // Jangan pernah memperbesar ukuran byte file yang sudah berbentuk WebP valid & sesuai dimensi.
    if (
      isAlreadyBoundedWebp &&
      buffer.length <= targetMaxBytes &&
      buffer.length <= bestBuffer.length
    ) {
      return { buffer, mimeType: 'image/webp' };
    }

    return { buffer: bestBuffer, mimeType: 'image/webp' };
  } catch {
    throw new AppError(422, 'File gambar tidak valid atau gagal diproses');
  }
}

export {
  AVATAR_WEBP_QUALITY,
  DEFAULT_WEBP_QUALITY,
  SIGNATURE_WEBP_QUALITY,
  SKILL_ICON_WEBP_QUALITY,
  TEMPLATE_WEBP_QUALITY,
};

export function buildPublicId(originalName: string, mimeType: string): string {
  const base = path
    .basename(originalName, path.extname(originalName))
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .slice(0, 60);
  return `${base}-${randomUUID()}.${getExtensionFromMime(mimeType)}`;
}

export async function ensureUploadDir(): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true });
}

export async function saveUpload(buffer: Buffer, publicId: string): Promise<string> {
  await ensureUploadDir();
  const filePath = path.join(UPLOAD_DIR, publicId);
  await writeFile(filePath, buffer);
  return filePath;
}

export async function readUpload(publicId: string): Promise<Buffer> {
  return readFile(path.join(UPLOAD_DIR, publicId));
}

export async function deleteUpload(publicId: string): Promise<void> {
  try {
    await unlink(path.join(UPLOAD_DIR, publicId));
  } catch {
    // File fisik sudah tidak ada — abaikan agar soft delete tetap sukses.
  }
}

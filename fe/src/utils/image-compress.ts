import { extractR2Key, getFilePreviewUrl } from './file-preview';

export const SKILL_ICON_MAX_DIMENSION = 256;
export const SKILL_ICON_TARGET_BYTES = 50 * 1024;
export const SKILL_ICON_RAW_MAX_BYTES = 5 * 1024 * 1024; // Batas keamanan sebelum kompresi di browser

const DEFAULT_WEBP_QUALITY_STEPS = [0.8, 0.65, 0.5, 0.36, 0.24] as const;

const KNOWN_R2_PREFIXES = [
  'avatars/',
  'cv/',
  'surat-pengantar/',
  'univImage/',
  'skillImage/',
  'certificate-templates/',
  'id-card-templates/',
  'signatures/',
  'sertifikat/',
  'fileuniv/',
  'corrections/',
] as const;

export interface WebpCompressOptions {
  maxDimension?: number;
  targetMaxBytes?: number;
  dimensionSteps?: number[];
  qualitySteps?: readonly number[];
}

export interface CompressedImageResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  isWebp: boolean;
}

/**
 * Menghitung dimensi baru secara proporsional tanpa memperbesar gambar yang sudah kecil.
 */
export function calculateScaledDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number; scale: number } {
  if (width <= 0 || height <= 0 || maxDimension <= 0) {
    return { width: 1, height: 1, scale: 1 };
  }
  const longestSide = Math.max(width, height);
  const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}

/**
 * Mengubah nama file asli agar berakhiran `.webp` secara aman.
 */
export function toWebpFilename(originalName: string, fallbackBase = 'icon'): string {
  const base = originalName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${base || fallbackBase}.webp`;
}

/**
 * Menyelesaikan URL tampilan ikon keterampilan agar kompatibel dengan proxy internal R2
 * maupun path lokal/blob tanpa memecah URL eksternal non-R2.
 */
export function resolveSkillIconPreviewSrc(icon?: string | null): string {
  if (!icon) return '';
  const trimmed = icon.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('/api/files/preview') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }

  const key = extractR2Key(trimmed);
  const isR2Object =
    KNOWN_R2_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
    trimmed.includes('.r2.dev/') ||
    trimmed.includes('.cloudflarestorage.com/');

  if (isR2Object) {
    return getFilePreviewUrl(trimmed);
  }

  return trimmed;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', () => reject(new Error('Gagal membaca file gambar.')));
    image.setAttribute('crossOrigin', 'anonymous');
    image.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function drawScaledCanvas(
  sourceCanvas: HTMLCanvasElement,
  maxDimension: number,
): HTMLCanvasElement {
  const { width, height, scale } = calculateScaledDimensions(
    sourceCanvas.width,
    sourceCanvas.height,
    maxDimension,
  );
  if (scale === 1) return sourceCanvas;

  const resizedCanvas = document.createElement('canvas');
  resizedCanvas.width = width;
  resizedCanvas.height = height;
  const resizedCtx = resizedCanvas.getContext('2d');
  if (!resizedCtx) return sourceCanvas;

  resizedCtx.imageSmoothingEnabled = true;
  resizedCtx.imageSmoothingQuality = 'high';
  resizedCtx.drawImage(sourceCanvas, 0, 0, width, height);
  return resizedCanvas;
}

/**
 * Mengompres canvas secara iteratif (resolusi + kualitas WebP) menuju `targetMaxBytes`.
 */
export async function compressCanvasToWebp(
  sourceCanvas: HTMLCanvasElement,
  options: WebpCompressOptions = {},
): Promise<Blob | null> {
  const maxDimension = options.maxDimension ?? SKILL_ICON_MAX_DIMENSION;
  const targetMaxBytes = options.targetMaxBytes ?? SKILL_ICON_TARGET_BYTES;
  const qualitySteps = options.qualitySteps ?? DEFAULT_WEBP_QUALITY_STEPS;
  const dimensionSteps = (options.dimensionSteps ?? [maxDimension, 192, 128]).filter(
    (dim, idx, arr) => dim <= maxDimension && dim > 0 && arr.indexOf(dim) === idx,
  );

  let bestBlob: Blob | null = null;

  for (const dim of dimensionSteps) {
    const workingCanvas = drawScaledCanvas(sourceCanvas, dim);
    for (const quality of qualitySteps) {
      const candidate = await canvasToBlob(workingCanvas, 'image/webp', quality);
      if (!candidate) continue;

      // Browser lawas bisa fallback PNG saat diminta image/webp — hentikan loop WebP bila demikian.
      if (candidate.type !== 'image/webp') {
        const fallback = await canvasToBlob(workingCanvas, 'image/png');
        return fallback ?? candidate;
      }

      if (!bestBlob || candidate.size < bestBlob.size) {
        bestBlob = candidate;
      }
      if (candidate.size <= targetMaxBytes) {
        return candidate;
      }
    }
  }

  return bestBlob;
}

/**
 * Mengompres File gambar (PNG/JPG/WebP) langsung menjadi `.webp` ringan di browser
 * dengan mempertahankan transparansi (alpha) dan proporsi aspek rasio.
 */
export async function compressImageFileToWebp(
  file: File,
  options: {
    maxDimension?: number;
    targetMaxBytes?: number;
    fileNameBase?: string;
  } = {},
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? SKILL_ICON_MAX_DIMENSION;
  const targetMaxBytes = options.targetMaxBytes ?? SKILL_ICON_TARGET_BYTES;
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImageElement(objectUrl);
    const { width, height } = calculateScaledDimensions(
      image.naturalWidth || image.width,
      image.naturalHeight || image.height,
      maxDimension,
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan kanvas gambar.');
    }

    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);

    const blob = await compressCanvasToWebp(canvas, {
      maxDimension,
      targetMaxBytes,
      dimensionSteps: [maxDimension, Math.round(maxDimension * 0.75), 128],
    });

    if (!blob) {
      throw new Error('Gagal mengompres gambar ke format WebP.');
    }

    const isWebp = blob.type === 'image/webp';
    const outputFilename = isWebp ? toWebpFilename(options.fileNameBase ?? file.name) : file.name;
    const compressedFile = new File([blob], outputFilename, {
      type: blob.type || 'image/webp',
    });

    return {
      file: compressedFile,
      originalSize: file.size,
      compressedSize: compressedFile.size,
      width,
      height,
      isWebp,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

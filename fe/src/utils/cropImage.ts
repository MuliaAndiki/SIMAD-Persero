/**
 * Utilities for cropping images using canvas
 */

export const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', (error) => reject(error));
    image.setAttribute('crossOrigin', 'anonymous'); // needed to avoid cross-origin issues
    image.src = url;
  });

export function getRadianAngle(degreeValue: number) {
  return (degreeValue * Math.PI) / 180;
}

/**
 * Returns the new bounding area of a rotated rectangle.
 */
export function rotateSize(width: number, height: number, rotation: number) {
  const rotRad = getRadianAngle(rotation);

  return {
    width: Math.abs(Math.cos(rotRad) * width) + Math.abs(Math.sin(rotRad) * height),
    height: Math.abs(Math.sin(rotRad) * width) + Math.abs(Math.cos(rotRad) * height),
  };
}

const DEFAULT_AVATAR_MAX_DIMENSION = 512;
const DEFAULT_AVATAR_TARGET_BYTES = 50 * 1024; // ~50 KB untuk foto profil seringkas mungkin
const QUALITY_CANDIDATES = [0.72, 0.56, 0.42, 0.3, 0.22] as const;

export interface CropImageOptions {
  maxDimension?: number;
  targetMaxBytes?: number;
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function drawScaledCanvas(
  sourceCanvas: HTMLCanvasElement,
  maxDimension: number,
): HTMLCanvasElement {
  const longestSide = Math.max(sourceCanvas.width, sourceCanvas.height);
  const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;
  const targetWidth = Math.max(1, Math.round(sourceCanvas.width * scale));
  const targetHeight = Math.max(1, Math.round(sourceCanvas.height * scale));

  if (scale === 1) return sourceCanvas;

  const resizedCanvas = document.createElement('canvas');
  resizedCanvas.width = targetWidth;
  resizedCanvas.height = targetHeight;
  const resizedCtx = resizedCanvas.getContext('2d');
  if (!resizedCtx) return sourceCanvas;

  resizedCtx.imageSmoothingEnabled = true;
  resizedCtx.imageSmoothingQuality = 'high';
  resizedCtx.drawImage(sourceCanvas, 0, 0, targetWidth, targetHeight);
  return resizedCanvas;
}

/**
 * Crop image using a canvas, resize to compact bounds, and compress to smallest `.webp` Blob.
 */
export default async function getCroppedImg(
  imageSrc: string,
  pixelCrop: { x: number; y: number; width: number; height: number },
  rotation = 0,
  flip = { horizontal: false, vertical: false },
  options: CropImageOptions = {},
): Promise<Blob | null> {
  const maxDimension = options.maxDimension ?? DEFAULT_AVATAR_MAX_DIMENSION;
  const targetMaxBytes = options.targetMaxBytes ?? DEFAULT_AVATAR_TARGET_BYTES;

  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return null;
  }

  const rotRad = getRadianAngle(rotation);

  // calculate bounding box of the rotated image
  const { width: bBoxWidth, height: bBoxHeight } = rotateSize(image.width, image.height, rotation);

  // set canvas size to match the bounding box
  canvas.width = bBoxWidth;
  canvas.height = bBoxHeight;

  // translate canvas context to a central location to allow rotating and flipping around the center
  ctx.translate(bBoxWidth / 2, bBoxHeight / 2);
  ctx.rotate(rotRad);
  ctx.scale(flip.horizontal ? -1 : 1, flip.vertical ? -1 : 1);
  ctx.translate(-image.width / 2, -image.height / 2);

  // draw rotated image
  ctx.drawImage(image, 0, 0);

  // extracted cropped image
  const data = ctx.getImageData(pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height);

  // set canvas width to final desired crop size - this will clear existing context
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  // paste generated crop image
  ctx.putImageData(data, 0, 0);

  // Resize & kompres iteratif ke WebP sekecil mungkin
  const dimensionSteps = [maxDimension, 384, 256].filter(
    (dim, idx, arr) => dim <= maxDimension && arr.indexOf(dim) === idx,
  );
  let bestBlob: Blob | null = null;

  for (const dim of dimensionSteps) {
    const workingCanvas = drawScaledCanvas(canvas, dim);
    for (const quality of QUALITY_CANDIDATES) {
      const candidate = await canvasToBlob(workingCanvas, 'image/webp', quality);
      if (!candidate) continue;

      // Browser lawas bisa fallback PNG saat diminta image/webp — hentikan loop WebP bila demikian.
      if (candidate.type !== 'image/webp') {
        const jpegFallback = await canvasToBlob(workingCanvas, 'image/jpeg', 0.72);
        return jpegFallback ?? candidate;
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

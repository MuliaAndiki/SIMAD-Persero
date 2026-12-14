/**
 * Utilities for cropping images using canvas
 */

import { compressCanvasToWebp } from './image-compress';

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

  // Resize & kompres iteratif ke WebP sekecil mungkin memakai utilitas bersama
  return compressCanvasToWebp(canvas, {
    maxDimension,
    targetMaxBytes,
    dimensionSteps: [maxDimension, 384, 256],
    qualitySteps: QUALITY_CANDIDATES,
  });
}

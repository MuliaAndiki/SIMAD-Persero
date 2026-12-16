export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

export function clampPct(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Number(Math.max(min, Math.min(max, value)).toFixed(2));
}

export interface DragCalculationInput {
  startXPct: number;
  startYPct: number;
  deltaX: number;
  deltaY: number;
  canvasWidth: number;
  canvasHeight: number;
  disableSnap?: boolean;
  snapCenterThresholdPct?: number;
}

export interface DragCalculationResult {
  xPct: number;
  yPct: number;
  snappedX: boolean;
  snappedY: boolean;
}

/**
 * Menghitung posisi pusat baru elemen (0..100%) berdasarkan pergeseran piksel pointer
 * relatif terhadap dimensi aktual area kanvas (`clientWidth` x `clientHeight`),
 * lengkap dengan magnetik halus ke garis tengah (50%).
 */
export function computeDraggedPositionPct({
  startXPct,
  startYPct,
  deltaX,
  deltaY,
  canvasWidth,
  canvasHeight,
  disableSnap = false,
  snapCenterThresholdPct = 0.85,
}: DragCalculationInput): DragCalculationResult {
  if (canvasWidth <= 0 || canvasHeight <= 0) {
    return {
      xPct: clampPct(startXPct),
      yPct: clampPct(startYPct),
      snappedX: false,
      snappedY: false,
    };
  }

  let nextX = clampPct(startXPct + (deltaX / canvasWidth) * 100);
  let nextY = clampPct(startYPct + (deltaY / canvasHeight) * 100);
  let snappedX = false;
  let snappedY = false;

  if (!disableSnap) {
    if (Math.abs(nextX - 50) <= snapCenterThresholdPct) {
      nextX = 50;
      snappedX = true;
    }
    if (Math.abs(nextY - 50) <= snapCenterThresholdPct) {
      nextY = 50;
      snappedY = true;
    }
  }

  return { xPct: nextX, yPct: nextY, snappedX, snappedY };
}

/**
 * Memeriksa apakah rasio gambar yang diunggah menyimpang jauh dari rasio cetak target
 * (non-blocking warning agar admin tahu gambar akan terpotong oleh object-cover).
 */
export function getAspectRatioWarning(
  naturalWidth: number,
  naturalHeight: number,
  targetRatio: number,
  targetLabel: string,
  tolerance = 0.14,
): string | null {
  if (naturalWidth <= 0 || naturalHeight <= 0 || targetRatio <= 0) return null;
  const actualRatio = naturalWidth / naturalHeight;
  const diff = Math.abs(actualRatio - targetRatio) / targetRatio;
  if (diff <= tolerance) return null;
  return `Rasio gambar (${naturalWidth}x${naturalHeight} px) berbeda cukup jauh dari standar ${targetLabel}. Sebagian tepi gambar mungkin terpotong saat cetak.`;
}

/** Membaca dimensi asli file gambar di browser untuk validasi rasio non-blocking. */
export function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const result = {
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      };
      URL.revokeObjectURL(url);
      resolve(result);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

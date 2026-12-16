'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { computeDraggedPositionPct } from './canvas-math';

export interface CanvasSize {
  width: number;
  height: number;
}

export interface SnapGuides {
  x: boolean;
  y: boolean;
}

export interface UseCanvasDragOptions {
  /** Kunci re-attach observer saat elemen kanvas di-mount ulang (mis. pindah tab Preview -> Editor). */
  mountKey?: string | boolean;
  /** Rasio fallback height/width sebelum pengukuran DOM pertama selesai. */
  aspectHeightOverWidth: number;
  /** Dipanggil kontinyu (live) saat elemen sedang digeser. */
  onDragMove: (id: string, xPct: number, yPct: number) => void;
  /** Dipanggil sekali saat drag selesai jika pointer benar-benar bergerak melewati ambang 3px. */
  onDragEnd?: (id: string, xPct: number, yPct: number) => void;
  /** Dipanggil ketika pointer mulai menyentuh elemen (untuk seleksi). */
  onSelect?: (id: string) => void;
}

interface ActiveDragSession {
  id: string;
  pointerId: number;
  target: HTMLElement;
  startClientX: number;
  startClientY: number;
  startXPct: number;
  startYPct: number;
  lastXPct: number;
  lastYPct: number;
  hasMoved: boolean;
}

const DRAG_THRESHOLD_PX = 3;

/**
 * Mesin drag kanvas berbasis Pointer Events (menggantikan react-draggable + bounds="parent").
 *
 * Keunggulan utama:
 * - Tidak mengalami teleport ke tepi kiri saat elemen lebar digeser dengan translate(-50%, -50%)
 * - Mengukur dimensi kanvas dari clientWidth/clientHeight secara sinkron (tanpa collapse (0,0))
 * - Mendukung sentuhan (touch-action: none + setPointerCapture) tanpa konflik scroll
 * - Menahan event click kanvas setelah drag berakhir agar elemen tidak langsung batal dipilih
 */
export function useCanvasDrag({
  mountKey,
  aspectHeightOverWidth,
  onDragMove,
  onDragEnd,
  onSelect,
}: UseCanvasDragOptions) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState<CanvasSize>({ width: 0, height: 0 });
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuides>({ x: false, y: false });

  const sessionRef = useRef<ActiveDragSession | null>(null);
  const suppressCanvasClickUntilRef = useRef<number>(0);

  // Gunakan ref agar listener global tidak perlu re-register saat callback berubah
  const onDragMoveRef = useRef(onDragMove);
  onDragMoveRef.current = onDragMove;
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // biome-ignore lint/correctness/useExhaustiveDependencies: mountKey intentionally re-attaches ResizeObserver when canvas remounts across tabs
  useLayoutEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const measure = () => {
      const width = el.clientWidth;
      const height = el.clientHeight || width * aspectHeightOverWidth;
      if (width > 0) {
        setCanvasSize((prev) =>
          Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
            ? prev
            : { width, height },
        );
      }
    };

    measure();
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        const height = entry.contentRect.height || width * aspectHeightOverWidth;
        if (width > 0) {
          setCanvasSize((prev) =>
            Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
              ? prev
              : { width, height },
          );
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mountKey, aspectHeightOverWidth]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = sessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const deltaX = e.clientX - session.startClientX;
      const deltaY = e.clientY - session.startClientY;

      if (!session.hasMoved) {
        if (Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) return;
        session.hasMoved = true;
        setActiveDragId(session.id);
      }

      e.preventDefault();
      const el = canvasRef.current;
      const width = el?.clientWidth || canvasSize.width;
      const height = el?.clientHeight || canvasSize.height;
      if (width <= 0 || height <= 0) return;

      const { xPct, yPct, snappedX, snappedY } = computeDraggedPositionPct({
        startXPct: session.startXPct,
        startYPct: session.startYPct,
        deltaX,
        deltaY,
        canvasWidth: width,
        canvasHeight: height,
        disableSnap: e.altKey,
      });

      session.lastXPct = xPct;
      session.lastYPct = yPct;
      setSnapGuides((prev) =>
        prev.x === snappedX && prev.y === snappedY ? prev : { x: snappedX, y: snappedY },
      );
      onDragMoveRef.current(session.id, xPct, yPct);
    };

    const finishDrag = (e: PointerEvent) => {
      const session = sessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      try {
        if (session.target.hasPointerCapture(e.pointerId)) {
          session.target.releasePointerCapture(e.pointerId);
        }
      } catch {
        // abaikan bila elemen sudah unmount
      }

      const wasDragged = session.hasMoved;
      const { id, lastXPct, lastYPct } = session;
      sessionRef.current = null;
      setActiveDragId(null);
      setSnapGuides({ x: false, y: false });

      if (wasDragged) {
        suppressCanvasClickUntilRef.current = Date.now() + 250;
        onDragEndRef.current?.(id, lastXPct, lastYPct);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [canvasSize.width, canvasSize.height]);

  const handleElementPointerDown = useCallback(
    (id: string, xPct: number, yPct: number) => (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();

      onSelectRef.current?.(id);

      const target = e.currentTarget;
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        // pointer capture opsional di lingkungan test
      }

      sessionRef.current = {
        id,
        pointerId: e.pointerId,
        target,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startXPct: xPct,
        startYPct: yPct,
        lastXPct: xPct,
        lastYPct: yPct,
        hasMoved: false,
      };
    },
    [],
  );

  const shouldSuppressCanvasClick = useCallback(() => {
    return Date.now() < suppressCanvasClickUntilRef.current;
  }, []);

  return {
    canvasRef,
    canvasSize,
    activeDragId,
    snapGuides,
    handleElementPointerDown,
    shouldSuppressCanvasClick,
  };
}

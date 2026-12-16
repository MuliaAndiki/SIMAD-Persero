'use client';

import { useEffect, useRef } from 'react';

export interface UseBuilderKeyboardOptions {
  enabled: boolean;
  hasSelected: boolean;
  canDeleteSelected?: boolean;
  onDeselect: () => void;
  onNudge: (dxPct: number, dyPct: number) => void;
  onDeleteSelected?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    Boolean(target.closest('[contenteditable="true"]'))
  );
}

/**
 * Pintasan keyboard untuk kedua Layout Builder (Sertifikat & ID Card):
 * - Escape: batalkan seleksi elemen
 * - Panah (0.5%) / Shift + Panah (2%): geser presisi elemen terpilih
 * - Delete / Backspace: hapus elemen kustom terpilih
 * - Ctrl/Cmd + Z: Undo, Ctrl/Cmd + Shift + Z / Ctrl + Y: Redo
 */
export function useBuilderKeyboard({
  enabled,
  hasSelected,
  canDeleteSelected = false,
  onDeselect,
  onNudge,
  onDeleteSelected,
  onUndo,
  onRedo,
}: UseBuilderKeyboardOptions) {
  const callbacksRef = useRef({
    onDeselect,
    onNudge,
    onDeleteSelected,
    onUndo,
    onRedo,
  });
  callbacksRef.current = {
    onDeselect,
    onNudge,
    onDeleteSelected,
    onUndo,
    onRedo,
  };

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;

      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          callbacksRef.current.onRedo?.();
        } else {
          callbacksRef.current.onUndo?.();
        }
        return;
      }
      if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        callbacksRef.current.onRedo?.();
        return;
      }

      if (e.key === 'Escape' && hasSelected) {
        e.preventDefault();
        callbacksRef.current.onDeselect();
        return;
      }

      if (!hasSelected) return;

      const step = e.shiftKey ? 2 : 0.5;
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          callbacksRef.current.onNudge(-step, 0);
          break;
        case 'ArrowRight':
          e.preventDefault();
          callbacksRef.current.onNudge(step, 0);
          break;
        case 'ArrowUp':
          e.preventDefault();
          callbacksRef.current.onNudge(0, -step);
          break;
        case 'ArrowDown':
          e.preventDefault();
          callbacksRef.current.onNudge(0, step);
          break;
        case 'Delete':
        case 'Backspace':
          if (canDeleteSelected) {
            e.preventDefault();
            callbacksRef.current.onDeleteSelected?.();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, hasSelected, canDeleteSelected]);
}

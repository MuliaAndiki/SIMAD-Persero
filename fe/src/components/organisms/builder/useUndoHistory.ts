'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface UndoHistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function pushHistorySnapshot<T>(
  state: UndoHistoryState<T>,
  nextPresent: T,
  maxSteps = 30,
  snapshotBefore?: T,
): UndoHistoryState<T> {
  const previous = snapshotBefore ?? state.present;
  if (JSON.stringify(previous) === JSON.stringify(nextPresent)) {
    return { ...state, present: nextPresent };
  }
  const nextPast = [...state.past, previous];
  if (nextPast.length > maxSteps) {
    nextPast.splice(0, nextPast.length - maxSteps);
  }
  return {
    past: nextPast,
    present: nextPresent,
    future: [],
  };
}

export function stepUndo<T>(state: UndoHistoryState<T>): UndoHistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1]!;
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function stepRedo<T>(state: UndoHistoryState<T>): UndoHistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0]!;
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}

/**
 * Stack Undo/Redo bertahap untuk editor layout dengan deteksi perubahan belum tersimpan
 * dan dukungan pembaruan live (mis. saat dragging/slider) sebelum commit riwayat.
 */
export function useUndoHistory<T>(initialValue: T, maxSteps = 30) {
  const [history, setHistory] = useState<UndoHistoryState<T>>(() => ({
    past: [],
    present: initialValue,
    future: [],
  }));
  const [savedSnapshot, setSavedSnapshot] = useState<T>(initialValue);
  const liveOriginRef = useRef<T | null>(null);

  /** Update langsung tanpa menulis stack (dipakai selama drag/slider bergerak). */
  const setLive = useCallback((updater: (prev: T) => T) => {
    setHistory((prev) => {
      if (liveOriginRef.current === null) {
        liveOriginRef.current = prev.present;
      }
      return {
        ...prev,
        present: updater(prev.present),
      };
    });
  }, []);

  /** Selesaikan gestur live (drag/slider) dan simpan 1 langkah riwayat ke stack Undo. */
  const commitLive = useCallback(() => {
    const origin = liveOriginRef.current;
    if (origin === null) return;
    liveOriginRef.current = null;
    setHistory((prev) => pushHistorySnapshot(prev, prev.present, maxSteps, origin));
  }, [maxSteps]);

  /** Ubah state sekaligus catat 1 langkah ke stack Undo. */
  const commit = useCallback(
    (updater: (prev: T) => T) => {
      liveOriginRef.current = null;
      setHistory((prev) => {
        const next = updater(prev.present);
        return pushHistorySnapshot(prev, next, maxSteps);
      });
    },
    [maxSteps],
  );

  const undo = useCallback(() => {
    liveOriginRef.current = null;
    setHistory((prev) => stepUndo(prev));
  }, []);

  const redo = useCallback(() => {
    liveOriginRef.current = null;
    setHistory((prev) => stepRedo(prev));
  }, []);

  /** Sinkronkan state dengan data server baru (reset stack & savedSnapshot). */
  const replaceFromServer = useCallback((nextValue: T) => {
    liveOriginRef.current = null;
    setHistory({ past: [], present: nextValue, future: [] });
    setSavedSnapshot(nextValue);
  }, []);

  /** Tandai snapshot saat ini sebagai tersimpan tanpa menghapus riwayat Undo. */
  const markSaved = useCallback((snapshot?: T) => {
    liveOriginRef.current = null;
    setSavedSnapshot((prev) => snapshot ?? prev);
  }, []);

  const hasChanges = useMemo(
    () => JSON.stringify(history.present) !== JSON.stringify(savedSnapshot),
    [history.present, savedSnapshot],
  );

  return {
    present: history.present,
    savedSnapshot,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    hasChanges,
    setLive,
    commitLive,
    commit,
    undo,
    redo,
    replaceFromServer,
    markSaved,
  };
}

/** Peringatkan browser bila user menutup/me-reload tab saat ada perubahan belum tersimpan. */
export function useUnsavedChangesWarning(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [enabled]);
}

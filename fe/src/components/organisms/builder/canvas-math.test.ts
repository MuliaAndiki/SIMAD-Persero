import { describe, expect, it } from 'bun:test';
import {
  clampPct,
  computeDraggedPositionPct,
  getAspectRatioWarning,
  isValidUuid,
} from './canvas-math';
import { pushHistorySnapshot, stepRedo, stepUndo } from './useUndoHistory';

describe('Builder Canvas Math & Undo/Redo Primitives', () => {
  it('validates UUID strings strictly and rejects non-UUID scope tokens', () => {
    expect(isValidUuid('11111111-1111-4111-8111-111111111111')).toBe(true);
    expect(isValidUuid('ALL')).toBe(false);
    expect(isValidUuid('')).toBe(false);
    expect(isValidUuid(null)).toBe(false);
    expect(isValidUuid('../etc/passwd')).toBe(false);
  });

  it('clamps coordinates accurately and snaps near center 50% unless disabled', () => {
    expect(clampPct(125.678)).toBe(100);
    expect(clampPct(-12)).toBe(0);
    expect(clampPct(Number.NaN)).toBe(0);

    // Dragging element from 40% to ~50.4% snaps to exact 50%
    const snapped = computeDraggedPositionPct({
      startXPct: 40,
      startYPct: 30,
      deltaX: 104,
      deltaY: 100,
      canvasWidth: 1000,
      canvasHeight: 500,
    });
    expect(snapped.xPct).toBe(50);
    expect(snapped.snappedX).toBe(true);
    expect(snapped.yPct).toBe(50);
    expect(snapped.snappedY).toBe(true);

    // Alt key (disableSnap: true) keeps raw precise coordinate
    const free = computeDraggedPositionPct({
      startXPct: 40,
      startYPct: 30,
      deltaX: 104,
      deltaY: 98,
      canvasWidth: 1000,
      canvasHeight: 500,
      disableSnap: true,
    });
    expect(free.xPct).toBe(50.4);
    expect(free.snappedX).toBe(false);

    // Clamps edges cleanly without teleporting
    const edge = computeDraggedPositionPct({
      startXPct: 90,
      startYPct: 5,
      deltaX: 500,
      deltaY: -200,
      canvasWidth: 400,
      canvasHeight: 600,
    });
    expect(edge.xPct).toBe(100);
    expect(edge.yPct).toBe(0);
  });

  it('warns only when uploaded template aspect ratio diverges significantly from target print ratio', () => {
    // Exact A4 landscape (2970x2100) -> no warning
    expect(getAspectRatioWarning(2970, 2100, 297 / 210, 'A4 Landscape')).toBeNull();
    // Square image on A4 landscape -> warning
    expect(getAspectRatioWarning(1000, 1000, 297 / 210, 'A4 Landscape')).toContain('Rasio gambar');
    // Portrait CR80 (550x850) -> no warning
    expect(getAspectRatioWarning(550, 850, 55 / 85, 'CR80 Portrait')).toBeNull();
    // Landscape image on Portrait CR80 -> warning
    expect(getAspectRatioWarning(1200, 800, 55 / 85, 'CR80 Portrait')).toContain('CR80 Portrait');
  });

  it('maintains bounded step-by-step Undo/Redo history and clears future on new branch', () => {
    let state = { past: [] as number[], present: 0, future: [] as number[] };
    state = pushHistorySnapshot(state, 1, 3);
    state = pushHistorySnapshot(state, 2, 3);
    state = pushHistorySnapshot(state, 3, 3);
    state = pushHistorySnapshot(state, 4, 3);

    // Bounded to 3 past steps: [1, 2, 3], present: 4
    expect(state.past).toEqual([1, 2, 3]);
    expect(state.present).toBe(4);

    // Duplicate snapshot is ignored
    const dup = pushHistorySnapshot(state, 4, 3);
    expect(dup.past).toEqual([1, 2, 3]);

    // Step undo twice
    state = stepUndo(state);
    expect(state.present).toBe(3);
    expect(state.future).toEqual([4]);

    state = stepUndo(state);
    expect(state.present).toBe(2);
    expect(state.future).toEqual([3, 4]);

    // Step redo once
    state = stepRedo(state);
    expect(state.present).toBe(3);
    expect(state.future).toEqual([4]);

    // Pushing new change clears future branch
    state = pushHistorySnapshot(state, 99, 3);
    expect(state.present).toBe(99);
    expect(state.future).toEqual([]);
  });
});

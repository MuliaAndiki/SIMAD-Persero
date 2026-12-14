import { describe, expect, it } from 'bun:test';
import {
  DAY_MS,
  buildPublicVerifyPath,
  buildPublicVerifyUrl,
  getCertificateRetentionState,
} from './certificate-retention';

describe('certificate-retention helper', () => {
  const baseNow = new Date('2026-12-10T00:00:00.000Z').getTime();

  it('computes active 15-day retention state and progress accurately', () => {
    const expiresAt = new Date(baseNow + 10 * DAY_MS + 4 * 3_600_000).toISOString();
    const state = getCertificateRetentionState({
      hasActiveFile: true,
      fileExpiresAt: expiresAt,
      fileDeletedAt: null,
      nowMs: baseNow,
    });

    expect(state.isLocked).toBe(false);
    expect(state.tone).toBe('active');
    expect(state.days).toBe(10);
    expect(state.hours).toBe(4);
    expect(state.countdownText).toBe('10 hari 4 jam tersisa');
    expect(state.progressPercent).toBeGreaterThan(65);
  });

  it('marks H-3 window as warning tone', () => {
    const expiresAt = new Date(baseNow + 2 * DAY_MS + 3 * 3_600_000).toISOString();
    const state = getCertificateRetentionState({
      hasActiveFile: true,
      fileExpiresAt: expiresAt,
      fileDeletedAt: null,
      nowMs: baseNow,
    });

    expect(state.isLocked).toBe(false);
    expect(state.isWarningWindow).toBe(true);
    expect(state.tone).toBe('warning');
    expect(state.statusBadgeLabel).toBe('H-2 Dihapus (3j)');
  });

  it('locks download immediately when fileDeletedAt is set or fileExpiresAt passed', () => {
    const deletedState = getCertificateRetentionState({
      hasActiveFile: false,
      fileExpiresAt: new Date(baseNow + 5 * DAY_MS).toISOString(),
      fileDeletedAt: new Date(baseNow - 60_000).toISOString(),
      nowMs: baseNow,
    });
    expect(deletedState.isLocked).toBe(true);
    expect(deletedState.isDeleted).toBe(true);
    expect(deletedState.tone).toBe('expired');
    expect(deletedState.progressPercent).toBe(0);

    const expiredByClock = getCertificateRetentionState({
      hasActiveFile: true,
      fileExpiresAt: new Date(baseNow - 1_000).toISOString(),
      fileDeletedAt: null,
      nowMs: baseNow,
    });
    expect(expiredByClock.isLocked).toBe(true);
    expect(expiredByClock.isExpiredByTime).toBe(true);
    expect(expiredByClock.statusBadgeLabel).toBe('PDF R2 Terkunci');
  });

  it('builds public verification paths and URLs safely', () => {
    expect(buildPublicVerifyPath('SIMAD-AB23-CD45')).toBe('/verify/SIMAD-AB23-CD45');
    expect(buildPublicVerifyPath('')).toBe('/verify');
    expect(buildPublicVerifyUrl('SIMAD-AB23-CD45', 'https://simad.pln.co.id/')).toBe(
      'https://simad.pln.co.id/verify/SIMAD-AB23-CD45',
    );
  });
});

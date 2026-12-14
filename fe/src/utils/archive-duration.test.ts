import { describe, expect, it } from 'bun:test';
import {
  formatInternshipDuration,
  formatShortDateId,
  isInternshipArchivedStatus,
} from './archive-duration';

describe('archive-duration helper', () => {
  it('formats inclusive duration in days and months cleanly', () => {
    expect(formatInternshipDuration('2026-07-01', '2026-08-31')).toBe('62 hari (2,1 bulan)');
    expect(formatInternshipDuration('2026-07-01', '2026-07-14')).toBe('14 hari');
    expect(formatInternshipDuration(null, null, 90)).toBe('90 hari (3 bulan)');
    expect(formatInternshipDuration(null, null)).toBe('-');
  });

  it('detects ARCHIVED internship status and formats valid dates safely', () => {
    expect(isInternshipArchivedStatus('ARCHIVED')).toBe(true);
    expect(isInternshipArchivedStatus('archived')).toBe(true);
    expect(isInternshipArchivedStatus('COMPLETED')).toBe(false);
    expect(formatShortDateId(null)).toBe('-');
    expect(formatShortDateId('invalid-date')).toBe('-');
  });
});

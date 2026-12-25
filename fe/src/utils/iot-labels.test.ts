import { describe, expect, test } from 'bun:test';
import {
  formatRfidUidInput,
  getAttendanceMethodLabel,
  getIotReasonLabel,
  isDeviceOnline,
  isValidRfidUid,
} from './iot-labels';

describe('iot-labels utilities', () => {
  test('formatRfidUidInput memformat hex mentah ke format XX:XX:XX:XX', () => {
    expect(formatRfidUidInput('04a1b2c3')).toBe('04:A1:B2:C3');
    expect(formatRfidUidInput('04-a1 b2:c3:d4:e5:f6')).toBe('04:A1:B2:C3:D4:E5:F6');
    expect(formatRfidUidInput('xyz')).toBe('');
  });

  test('isValidRfidUid memvalidasi panjang 4, 7, atau 10 byte', () => {
    expect(isValidRfidUid('04:A1:B2:C3')).toBe(true);
    expect(isValidRfidUid('04:A1:B2:C3:D4:E5:F6')).toBe(true);
    expect(isValidRfidUid('04:A1')).toBe(false);
    expect(isValidRfidUid('04:A1:B2:C3:D4')).toBe(false);
  });

  test('isDeviceOnline menghitung ambang 2 menit ketika flag server absen', () => {
    const now = new Date('2026-12-25T10:00:00.000Z').getTime();
    expect(isDeviceOnline({ isOnline: true, lastSeenAt: null }, now)).toBe(true);
    expect(isDeviceOnline({ lastSeenAt: '2026-12-25T09:58:30.000Z' }, now)).toBe(true);
    expect(isDeviceOnline({ lastSeenAt: '2026-12-25T09:57:00.000Z' }, now)).toBe(false);
    expect(isDeviceOnline({ lastSeenAt: null }, now)).toBe(false);
  });

  test('getAttendanceMethodLabel dan getIotReasonLabel memetakan nilai baku', () => {
    expect(getAttendanceMethodLabel('rfid')).toBe('RFID');
    expect(getAttendanceMethodLabel('GPS')).toBe('GPS');
    expect(getAttendanceMethodLabel('CORRECTION')).toBe('Koreksi');
    expect(getIotReasonLabel('DUPLICATE_COOLDOWN')).toContain('60 detik');
  });
});

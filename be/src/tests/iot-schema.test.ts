import { describe, expect, test } from 'bun:test';
import { AttendanceMethod } from '@/types/attendance.types';
import {
  IotAttendanceAction,
  IotAttendanceResult,
  IotAudioTrack,
  IotDeviceMode,
  IotProvisioningStatus,
  IotReasonCode,
  RfidCardStatus,
} from '@/types/iot.types';
import {
  generateClaimCode,
  generateDeviceCode,
  generateIotApiKey,
  hashIotApiKey,
  normalizeRfidUid,
  resolveIotDeviceFeedback,
  verifyIotApiKey,
} from '@/utils/iot.util';
import prisma from '../../prisma/client';

describe('IoT RFID Utilities & Security Primitives (Sprint 2)', () => {
  test('normalizeRfidUid normalizes 4-byte, 7-byte, and 10-byte ISO 14443A UIDs cleanly', () => {
    expect(normalizeRfidUid('a1:b2:c3:d4')).toBe('A1B2C3D4');
    expect(normalizeRfidUid(' 04-ab-12-34-56-78-90 ')).toBe('04AB1234567890');
    expect(normalizeRfidUid('de ad be ef 01 02 03 04 05 06')).toBe('DEADBEEF010203040506');

    expect(normalizeRfidUid('')).toBeNull();
    expect(normalizeRfidUid(null)).toBeNull();
    expect(normalizeRfidUid('ABC')).toBeNull(); // terlalu pendek
    expect(normalizeRfidUid('A1B2C3D')).toBeNull(); // panjang ganjil
    expect(normalizeRfidUid('ZZ112233')).toBeNull(); // karakter non-hex
  });

  test('generateIotApiKey & verifyIotApiKey enforce SHA-256 hashing and timing-safe checks', () => {
    const generated = generateIotApiKey();
    expect(generated.rawKey.startsWith('simad_iot_')).toBe(true);
    expect(generated.prefix).toBe(generated.rawKey.slice(0, 18));
    expect(generated.hash).toBe(hashIotApiKey(generated.rawKey));
    expect(generated.hash).not.toContain(generated.rawKey);

    expect(verifyIotApiKey(generated.rawKey, generated.hash)).toBe(true);
    expect(verifyIotApiKey(`${generated.rawKey}x`, generated.hash)).toBe(false);
    expect(verifyIotApiKey('simad_iot_wrong_key', generated.hash)).toBe(false);
    expect(verifyIotApiKey('', generated.hash)).toBe(false);
  });

  test('generateClaimCode & generateDeviceCode produce readable, unambiguous identifiers', () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateClaimCode();
      expect(code).toHaveLength(6);
      expect(code).not.toMatch(/[01IOL]/);
    }

    expect(generateDeviceCode('uid-aceh', 1)).toBe('IOT-UIDACE-001');
    expect(generateDeviceCode('UP3', 12)).toBe('IOT-UP3-012');
    expect(generateDeviceCode('---', 0)).toBe('IOT-PLN-001');
  });

  test('resolveIotDeviceFeedback maps reason codes to OLED text and DFPlayer audio tracks', () => {
    const okIn = resolveIotDeviceFeedback(IotReasonCode.OK_CHECK_IN, 'Mulia Andiki');
    expect(okIn.oledLine1).toBe('MASUK BERHASIL');
    expect(okIn.oledLine2).toBe('Mulia Andiki');
    expect(okIn.audioTrack).toBe(IotAudioTrack.CHECK_IN_SUCCESS);

    const lateIn = resolveIotDeviceFeedback(
      IotReasonCode.OK_CHECK_IN_LATE,
      'Nama Peserta Sangat Panjang Sekali',
    );
    expect(lateIn.oledLine1).toBe('MASUK TERLAMBAT');
    expect(lateIn.oledLine2.length).toBeLessThanOrEqual(20);
    expect(lateIn.audioTrack).toBe(IotAudioTrack.CHECK_IN_LATE);

    const unknownCard = resolveIotDeviceFeedback(IotReasonCode.CARD_NOT_REGISTERED);
    expect(unknownCard.audioTrack).toBe(IotAudioTrack.CARD_UNREGISTERED);

    const dupTap = resolveIotDeviceFeedback(IotReasonCode.DUPLICATE_COOLDOWN, 'Budi');
    expect(dupTap.audioTrack).toBe(IotAudioTrack.DUPLICATE_OR_ALREADY_DONE);
  });

  test('domain constants and Prisma Client expose IotDevice, RfidCard, and IotAttendanceLog models', () => {
    expect(AttendanceMethod.GPS).toBe('GPS');
    expect(AttendanceMethod.RFID).toBe('RFID');
    expect(IotProvisioningStatus.PENDING).toBe('PENDING');
    expect(IotDeviceMode.ENROLLMENT).toBe('ENROLLMENT');
    expect(RfidCardStatus.REVOKED).toBe('REVOKED');
    expect(IotAttendanceAction.CHECK_IN).toBe('CHECK_IN');
    expect(IotAttendanceResult.REJECTED).toBe('REJECTED');

    expect(typeof prisma.iotDevice.findUnique).toBe('function');
    expect(typeof prisma.rfidCard.findUnique).toBe('function');
    expect(typeof prisma.iotAttendanceLog.create).toBe('function');
  });
});
